import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserStatus } from '@prisma/client';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { PASSWORD_RESET_MAILER } from './password-reset-mailer.interface';

describe('AuthService.refresh() — security', () => {
  let service: AuthService;
  let prisma: { user: { findUnique: jest.Mock }; refreshToken: { findUnique: jest.Mock; delete: jest.Mock } };

  const mockUser = {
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
            },
            user: { findUnique: userFindUnique },
          },
        },
        {
          provide: JwtService,
          useValue: { sign: jest.fn(() => 'access-token') },
        },
        {
          provide: ConfigService,
          useValue: { get: jest.fn((key: string) => (key === 'JWT_ACCESS_TTL' ? '15m' : key === 'JWT_REFRESH_TTL' ? '7d' : undefined)) },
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
      user: mockUser,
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
