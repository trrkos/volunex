import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserRole, UserStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import type { RegisterDto } from './dto/register.dto';
import type { LoginDto } from './dto/login.dto';
import type { PasswordResetMailer } from './password-reset-mailer.interface';
import { PASSWORD_RESET_MAILER } from './password-reset-mailer.interface';

const REFRESH_TOKEN_BYTES = 32;
const SALT_ROUNDS = 12;
const ALLOWED_REGISTER_ROLES: UserRole[] = [UserRole.VOLUNTEER, UserRole.ORGANIZER];

function hashRefreshTokenForLookup(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Сообщение при отказе по whitelist (вход/регистрация отключены). */
export const WHITELIST_FORBIDDEN_MESSAGE = 'Вход и регистрация временно отключены.';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
  avatar: string | null;
  skills: string[];
  locale: string | null;
  impactHours: number;
  bio: string | null;
  city: string | null;
  phone: string | null;
  telegram: string | null;
  settings: unknown;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthTokens {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

function toAuthUser(row: {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
  avatar?: string | null;
  skills?: string[] | null;
  locale?: string | null;
  impactHours?: number | null;
  bio?: string | null;
  city?: string | null;
  phone?: string | null;
  telegram?: string | null;
  settings?: unknown;
  createdAt: Date;
  updatedAt: Date;
}): AuthUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    status: row.status,
    avatar: row.avatar ?? null,
    skills: Array.isArray(row.skills) ? row.skills : [],
    locale: row.locale ?? null,
    impactHours: typeof row.impactHours === 'number' ? row.impactHours : 0,
    bio: row.bio ?? null,
    city: row.city ?? null,
    phone: row.phone ?? null,
    telegram: row.telegram ?? null,
    settings: row.settings ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly redis: RedisService,
    @Optional()
    @Inject(PASSWORD_RESET_MAILER)
    private readonly passwordResetMailer: PasswordResetMailer | null,
  ) {}

  /** По умолчанию true: при пустом WHITELIST_EMAILS вход и регистрация отключены. Чтобы открыть всем — задай WHITELIST_ENABLED=false. */
  private isWhitelistEnabled(): boolean {
    return this.config.get<string>('WHITELIST_ENABLED') !== 'false';
  }

  private getAllowedEmails(): Set<string> {
    const raw = this.config.get<string>('WHITELIST_EMAILS') ?? '';
    const list = raw.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
    return new Set(list);
  }

  private checkWhitelist(email: string): void {
    if (!this.isWhitelistEnabled()) return;
    const allowed = this.getAllowedEmails();
    if (!allowed.has(email.trim().toLowerCase())) {
      throw new ForbiddenException({
        message: WHITELIST_FORBIDDEN_MESSAGE,
        code: 'FORBIDDEN',
      });
    }
  }

  async register(dto: RegisterDto): Promise<AuthTokens> {
    if (!ALLOWED_REGISTER_ROLES.includes(dto.role)) {
      throw new ForbiddenException({ message: 'Invalid role for registration', code: 'FORBIDDEN' });
    }
    this.checkWhitelist(dto.email);
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException({ message: 'Email already registered', code: 'CONFLICT' });
    }
    const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        name: dto.name,
        role: dto.role,
        status: UserStatus.ACTIVE,
        termsAcceptedAt: new Date(),
      },
    });
    const tokens = await this.issueTokens(user);
    return tokens;
  }

  async login(dto: LoginDto): Promise<AuthTokens> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) {
      this.logger.warn(`Failed login attempt for email: ${dto.email}`);
      throw new UnauthorizedException({ message: 'Invalid email or password', code: 'UNAUTHORIZED' });
    }
    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) {
      this.logger.warn(`Failed login attempt for email: ${dto.email}`);
      throw new UnauthorizedException({ message: 'Invalid email or password', code: 'UNAUTHORIZED' });
    }
    if (user.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException({
        message: 'Account is suspended or deleted',
        code: 'FORBIDDEN',
      });
    }
    this.checkWhitelist(user.email);
    this.logger.log(`Successful login for user: ${user.id}`);
    return this.issueTokens(user);
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    type UserForTokens = {
      id: string; email: string; name: string; role: UserRole; status: UserStatus;
      avatar: string | null; skills: string[]; locale: string | null; impactHours: number;
      bio: string | null; city: string | null; phone: string | null; telegram: string | null;
      settings: unknown; createdAt: Date; updatedAt: Date;
    };
    let user: UserForTokens | null = null;

    if (this.redis.isEnabled) {
      const refreshTokenLookupHash = hashRefreshTokenForLookup(refreshToken);
      const userId = await this.redis.get(`refresh:${refreshTokenLookupHash}`);
      if (userId) {
        user = await this.prisma.user.findUnique({
          where: { id: userId },
          select: {
            id: true, email: true, name: true, role: true, status: true, avatar: true,
            skills: true, locale: true, impactHours: true, bio: true, city: true,
            phone: true, telegram: true, settings: true, createdAt: true, updatedAt: true,
          },
        });
        await this.redis.del(`refresh:${refreshTokenLookupHash}`);
      }
    }

    if (!user) {
      const refreshTokenLookupHash = hashRefreshTokenForLookup(refreshToken);
      const row = await this.prisma.refreshToken.findUnique({
        where: { token: refreshTokenLookupHash },
        include: { user: true },
      });
      if (!row || row.expiresAt < new Date()) {
        this.logger.warn('Invalid or expired refresh token used');
        throw new UnauthorizedException({ message: 'Invalid or expired refresh token', code: 'UNAUTHORIZED' });
      }
      user = row.user as UserForTokens;
      await this.prisma.refreshToken.delete({ where: { id: row.id } });
    }

    const userRow = await this.prisma.user.findUnique({
      where: { id: (user as UserForTokens).id },
      select: { refreshTokenHash: true, status: true },
    });
    if (!userRow?.refreshTokenHash || userRow.status !== UserStatus.ACTIVE) {
      this.logger.warn('Refresh token invalidated (user blocked or token revoked)');
      throw new UnauthorizedException({ message: 'Invalid or expired refresh token', code: 'UNAUTHORIZED' });
    }
    const tokenMatches = await bcrypt.compare(refreshToken, userRow.refreshTokenHash);
    if (!tokenMatches) {
      this.logger.warn('Refresh token hash mismatch');
      throw new UnauthorizedException({ message: 'Invalid or expired refresh token', code: 'UNAUTHORIZED' });
    }

    return this.issueTokens(user as NonNullable<typeof user>);
  }

  private async issueTokens(user: {
    id: string;
    email: string;
    name: string;
    role: UserRole;
    status: UserStatus;
    avatar: string | null;
    skills: string[];
    locale: string | null;
    impactHours: number;
    bio: string | null;
    city: string | null;
    phone: string | null;
    telegram: string | null;
    settings: unknown;
    createdAt: Date;
    updatedAt: Date;
  }): Promise<AuthTokens> {
    const getEnv = (key: string, fallback: string) =>
      (this.config?.get?.(key) ?? process.env[key] ?? fallback) as string;
    const expiresIn = getEnv('JWT_ACCESS_TTL', '15m');
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role as UserRole,
      status: user.status as UserStatus,
    };
    const accessToken = this.jwt.sign(
      payload,
      { expiresIn } as import('@nestjs/jwt').JwtSignOptions,
    );
    const refreshTtl = getEnv('JWT_REFRESH_TTL', '7d');
    const refreshExpires = this.parseTtlToDate(refreshTtl);
    const refreshToken = randomBytes(REFRESH_TOKEN_BYTES).toString('hex');
    const refreshTokenLookupHash = hashRefreshTokenForLookup(refreshToken);
    const refreshTokenHash = await bcrypt.hash(refreshToken, SALT_ROUNDS);
    await this.prisma.$transaction([
      this.prisma.refreshToken.create({
        data: {
          userId: user.id,
          token: refreshTokenLookupHash,
          expiresAt: refreshExpires,
        },
      }),
      this.prisma.user.update({
        where: { id: user.id },
        data: { refreshTokenHash },
      }),
    ]);
    const refreshTtlSeconds = Math.max(1, Math.floor((refreshExpires.getTime() - Date.now()) / 1000));
    if (this.redis.isEnabled) {
      await this.redis.setex(`refresh:${refreshTokenLookupHash}`, refreshTtlSeconds, user.id);
    }
    return {
      user: toAuthUser(user),
      accessToken,
      refreshToken,
      expiresIn,
    };
  }

  private static readonly PASSWORD_RESET_TOKEN_BYTES = 32;
  private static readonly PASSWORD_RESET_EXPIRES_HOURS = 1;

  async requestPasswordReset(email: string): Promise<{ sent: true }> {
    const normalized = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email: normalized } });
    if (!user) return { sent: true };

    const token = randomBytes(AuthService.PASSWORD_RESET_TOKEN_BYTES).toString('hex');
    const expiresAt = new Date(Date.now() + AuthService.PASSWORD_RESET_EXPIRES_HOURS * 60 * 60 * 1000);
    await this.prisma.passwordResetToken.create({
      data: { userId: user.id, token, expiresAt },
    });
    const base = (this.config?.get?.('FRONTEND_URL') ?? process.env.FRONTEND_URL ?? 'http://localhost:3000').toString().replace(/\/+$/, '');
    const resetLink = `${base}/reset-password?token=${token}`;
    if (this.passwordResetMailer) {
      await this.passwordResetMailer.sendPasswordResetEmail(user.email, resetLink);
    }
    return { sent: true };
  }

  async resetPassword(token: string, newPassword: string): Promise<{ ok: true }> {
    const row = await this.prisma.passwordResetToken.findUnique({ where: { token } });
    if (!row) {
      throw new UnauthorizedException({ message: 'Invalid or expired reset token', code: 'UNAUTHORIZED' });
    }
    if (row.expiresAt < new Date()) {
      throw new BadRequestException({ message: 'Token expired', code: 'TOKEN_EXPIRED' });
    }
    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: row.userId }, data: { passwordHash } }),
      this.prisma.passwordResetToken.deleteMany({ where: { id: row.id } }),
    ]);
    return { ok: true };
  }

  /** Инвалидирует один refresh-токен (только если он принадлежит userId). Не бросает ошибку если токен не найден. */
  async logout(userId: string, refreshToken: string): Promise<void> {
    const refreshTokenLookupHash = hashRefreshTokenForLookup(refreshToken);
    if (this.redis.isEnabled) {
      const storedUserId = await this.redis.get(`refresh:${refreshTokenLookupHash}`);
      if (storedUserId === userId) {
        await this.redis.del(`refresh:${refreshTokenLookupHash}`);
      }
    }
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { refreshTokenHash: null } }),
      this.prisma.refreshToken.deleteMany({ where: { token: refreshTokenLookupHash, userId } }),
    ]);
  }

  /** Выход со всех устройств — удаляет все refresh-токены пользователя. */
  async logoutAll(userId: string): Promise<void> {
    if (this.redis.isEnabled) {
      const rows = await this.prisma.refreshToken.findMany({
        where: { userId },
        select: { token: true },
      });
      for (const row of rows) {
        await this.redis.del(`refresh:${row.token}`);
      }
    }
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { refreshTokenHash: null } }),
      this.prisma.refreshToken.deleteMany({ where: { userId } }),
    ]);
  }

  private ttlToSeconds(ttl: string): number {
    const m = ttl.match(/^(\d+)([smhd])$/);
    if (!m) return 900;
    const n = Number(m[1]);
    const unit = m[2];
    return unit === 's' ? n : unit === 'm' ? n * 60 : unit === 'h' ? n * 3600 : n * 86400;
  }

  private parseTtlToDate(ttl: string): Date {
    const m = ttl.match(/^(\d+)([smhd])$/);
    if (!m) return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const n = Number(m[1]);
    const unit = m[2];
    const ms =
      unit === 's' ? n * 1000
      : unit === 'm' ? n * 60 * 1000
      : unit === 'h' ? n * 60 * 60 * 1000
      : n * 24 * 60 * 60 * 1000;
    return new Date(Date.now() + ms);
  }
}
