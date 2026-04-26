import { ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserRole, UserStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { PASSWORD_RESET_MAILER } from './password-reset-mailer.interface';

jest.mock('bcrypt', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

const mockUser = {
  id: 'user-1',
  email: 'u@test.local',
  name: 'User',
  role: UserRole.VOLUNTEER,
  status: UserStatus.ACTIVE,
  avatar: null,
  skills: [] as string[],
  locale: null,
  impactHours: 0,
  bio: null,
  city: null,
  phone: null,
  telegram: null,
  settings: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  passwordHash: '$2b$10$hashed',
};

function createTestingModule(prismaOverrides: Record<string, unknown> = {}) {
  const userFindUnique = jest.fn();
  const userCreate = jest.fn();
  const userUpdate = jest.fn();
  const refreshTokenFindUnique = jest.fn();
  const refreshTokenCreate = jest.fn();
  const refreshTokenDelete = jest.fn();
  const transactionMock = jest.fn().mockImplementation((ops: Promise<unknown>[]) => Promise.all(ops));

  const prisma = {
    user: {
      findUnique: userFindUnique,
      create: userCreate,
      update: userUpdate,
    },
    refreshToken: {
      findUnique: refreshTokenFindUnique,
      create: refreshTokenCreate,
      delete: refreshTokenDelete,
    },
    $transaction: transactionMock,
    ...prismaOverrides,
  };

  const configGet = jest.fn((key: string) => {
    if (key === 'WHITELIST_ENABLED') return 'false';
    if (key === 'JWT_ACCESS_TTL') return '15m';
    if (key === 'JWT_REFRESH_TTL') return '7d';
    return undefined;
  });

  return Test.createTestingModule({
    providers: [
      AuthService,
      { provide: PrismaService, useValue: prisma },
      { provide: JwtService, useValue: { sign: jest.fn(() => 'mock_token') } },
      { provide: ConfigService, useValue: { get: configGet } },
      { provide: RedisService, useValue: { isEnabled: false } },
      { provide: PASSWORD_RESET_MAILER, useValue: null },
    ],
  }).compile().then((module) => ({
    module,
    prisma: module.get(PrismaService) as typeof prisma,
  }));
}

describe('AuthService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (bcrypt.hash as jest.Mock).mockResolvedValue('hashed_password');
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
  });

  describe('register()', () => {
    it('creates user with hashed password and returns tokens', async () => {
      const { module, prisma } = await createTestingModule();
      const service = module.get(AuthService);
      const createdUser = { ...mockUser, id: 'user-new', email: 'new@test.local', name: 'New User' };
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.user.create as jest.Mock).mockResolvedValue(createdUser);
      (prisma.refreshToken.create as jest.Mock).mockResolvedValue({ id: 'rt-1' });
      (prisma.user.update as jest.Mock).mockResolvedValue(createdUser);
      (bcrypt.hash as jest.Mock)
        .mockResolvedValueOnce('hashed_password')
        .mockResolvedValueOnce('hashed_refresh_token');

      const result = await service.register({
        email: 'new@test.local',
        password: 'password123',
        name: 'New User',
        role: UserRole.VOLUNTEER,
      });

      expect(bcrypt.hash).toHaveBeenCalledTimes(2);
      expect(bcrypt.hash).toHaveBeenNthCalledWith(1, 'password123', 12);
      expect(result.refreshToken).toMatch(/^[a-f0-9]{64}$/);
      expect(bcrypt.hash).toHaveBeenNthCalledWith(2, result.refreshToken, 12);
      expect(prisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            email: 'new@test.local',
            name: 'New User',
            role: UserRole.VOLUNTEER,
            status: UserStatus.ACTIVE,
            passwordHash: 'hashed_password',
          }),
        }),
      );
      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: createdUser.id },
          data: { refreshTokenHash: 'hashed_refresh_token' },
        }),
      );
      expect(result.accessToken).toBe('mock_token');
      expect(result.refreshToken).toBeDefined();
      expect(result.user).toBeDefined();
      expect(result.user.email).toBe('new@test.local');
    });

    it('throws ConflictException if email already exists', async () => {
      const { module, prisma } = await createTestingModule();
      const service = module.get(AuthService);
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser);

      await expect(
        service.register({
          email: 'u@test.local',
          password: 'password123',
          name: 'User',
          role: UserRole.VOLUNTEER,
        }),
      ).rejects.toThrow(ConflictException);

      expect(prisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe('login()', () => {
    it('returns tokens for valid credentials', async () => {
      const { module, prisma } = await createTestingModule();
      const service = module.get(AuthService);
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (prisma.refreshToken.create as jest.Mock).mockResolvedValue({ id: 'rt-1' });
      (prisma.user.update as jest.Mock).mockResolvedValue(mockUser);

      const result = await service.login({
        email: 'u@test.local',
        password: 'correct',
      });

      expect(bcrypt.compare).toHaveBeenCalledWith('correct', mockUser.passwordHash);
      expect(result.accessToken).toBe('mock_token');
      expect(result.user.email).toBe('u@test.local');
    });

    it('throws UnauthorizedException for wrong password', async () => {
      const { module, prisma } = await createTestingModule();
      const service = module.get(AuthService);
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.login({ email: 'u@test.local', password: 'wrong' }),
      ).rejects.toThrow(UnauthorizedException);

      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('throws ForbiddenException if user status is SUSPENDED', async () => {
      const { module, prisma } = await createTestingModule();
      const service = module.get(AuthService);
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        ...mockUser,
        status: UserStatus.SUSPENDED,
      });

      await expect(
        service.login({ email: 'u@test.local', password: 'correct' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws ForbiddenException if user status is DELETED', async () => {
      const { module, prisma } = await createTestingModule();
      const service = module.get(AuthService);
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        ...mockUser,
        status: UserStatus.DELETED,
      });

      await expect(
        service.login({ email: 'u@test.local', password: 'correct' }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('refresh()', () => {
    it('returns new token pair for valid refresh token', async () => {
      const { module, prisma } = await createTestingModule();
      const service = module.get(AuthService);
      (prisma.refreshToken.findUnique as jest.Mock).mockResolvedValue({
        id: 'rt-1',
        token: 'valid_refresh_token',
        expiresAt: new Date(Date.now() + 86400 * 1000),
        user: mockUser,
      });
      (prisma.refreshToken.delete as jest.Mock).mockResolvedValue(undefined);
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        refreshTokenHash: '$2b$10$stored',
        status: UserStatus.ACTIVE,
      });
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (prisma.refreshToken.create as jest.Mock).mockResolvedValue({ id: 'rt-2' });
      (prisma.user.update as jest.Mock).mockResolvedValue(mockUser);

      const result = await service.refresh('valid_refresh_token');

      expect(result.accessToken).toBe('mock_token');
      expect(result.refreshToken).toBeDefined();
      expect(result.user.id).toBe('user-1');
    });

    it('throws UnauthorizedException if refresh token not found in DB', async () => {
      const { module, prisma } = await createTestingModule();
      const service = module.get(AuthService);
      (prisma.refreshToken.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.refresh('invalid_or_missing_token')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});

describe('AuthService.refresh() — security', () => {
  let service: AuthService;
  let prisma: { user: { findUnique: jest.Mock }; refreshToken: { findUnique: jest.Mock; delete: jest.Mock } };

  const mockUserSecurity = {
    id: 'user-1',
    email: 'u@test.local',
    name: 'User',
    role: 'VOLUNTEER' as const,
    status: UserStatus.ACTIVE,
    avatar: null,
    skills: [],
    locale: null,
    impactHours: 0,
    bio: null,
    city: null,
    phone: null,
    telegram: null,
    settings: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
    const refreshTokenFindUnique = jest.fn();
    const refreshTokenDelete = jest.fn();
    const userFindUnique = jest.fn();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: {
            refreshToken: {
              findUnique: refreshTokenFindUnique,
              delete: refreshTokenDelete,
              create: jest.fn().mockResolvedValue({}),
            },
            user: { findUnique: userFindUnique, create: jest.fn(), update: jest.fn() },
            $transaction: jest.fn().mockImplementation((ops: Promise<unknown>[]) => Promise.all(ops)),
          },
        },
        {
          provide: JwtService,
          useValue: { sign: jest.fn(() => 'access-token') },
        },
        {
          provide: ConfigService,
          useValue: { get: jest.fn((key: string) => (key === 'JWT_ACCESS_TTL' ? '15m' : key === 'JWT_REFRESH_TTL' ? '7d' : key === 'WHITELIST_ENABLED' ? 'false' : undefined)) },
        },
        {
          provide: RedisService,
          useValue: { isEnabled: false },
        },
        { provide: PASSWORD_RESET_MAILER, useValue: null },
      ],
    }).compile();

    service = module.get(AuthService);
    prisma = module.get(PrismaService) as unknown as typeof prisma;

    refreshTokenFindUnique.mockResolvedValue({
      id: 'rt-1',
      token: 'any-token',
      expiresAt: new Date(Date.now() + 86400 * 1000),
      user: mockUserSecurity,
    });
    refreshTokenDelete.mockResolvedValue(undefined);
  });

  it('throws UnauthorizedException when refreshTokenHash is null', async () => {
    prisma.user.findUnique.mockResolvedValue({
      refreshTokenHash: null,
      status: UserStatus.ACTIVE,
    });

    await expect(service.refresh('any-token')).rejects.toThrow(UnauthorizedException);
  });

  it('throws UnauthorizedException when user status is SUSPENDED', async () => {
    prisma.user.findUnique.mockResolvedValue({
      refreshTokenHash: '$2b$10$dummyhash',
      status: UserStatus.SUSPENDED,
    });

    await expect(service.refresh('any-token')).rejects.toThrow(UnauthorizedException);
  });
});

describe('AuthService.requestPasswordReset with stub mailer', () => {
  let service: AuthService;
  const sendPasswordResetEmail = jest.fn().mockResolvedValue(undefined);

  beforeEach(async () => {
    const userFindUnique = jest.fn();
    const passwordResetTokenCreate = jest.fn().mockResolvedValue({});

    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: {
            user: { findUnique: userFindUnique },
            passwordResetToken: { create: passwordResetTokenCreate },
            refreshToken: { findUnique: jest.fn(), delete: jest.fn() },
          },
        },
        { provide: JwtService, useValue: { sign: jest.fn(() => 'access-token') } },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) =>
              key === 'FRONTEND_URL' ? 'http://localhost:3000' : key === 'JWT_ACCESS_TTL' ? '15m' : key === 'JWT_REFRESH_TTL' ? '7d' : undefined,
            ),
          },
        },
        { provide: RedisService, useValue: { isEnabled: false } },
        {
          provide: PASSWORD_RESET_MAILER,
          useValue: { sendPasswordResetEmail },
        },
      ],
    }).compile();

    service = module.get(AuthService);
    userFindUnique.mockResolvedValue({ id: 'u1', email: 'user@test.local' });
  });

  it('completes without throwing when stub mailer resolves', async () => {
    const result = await service.requestPasswordReset('user@test.local');
    expect(result).toEqual({ sent: true });
    expect(sendPasswordResetEmail).toHaveBeenCalledWith(
      'user@test.local',
      expect.stringContaining('token='),
    );
  });
});
