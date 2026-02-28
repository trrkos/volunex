import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import type { INestApplication } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { AppModule } from '../src/modules/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/modules/prisma/prisma.service';

describe('Auth (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    const config = app.get(ConfigService);
    prisma = app.get(PrismaService);

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    const origin = config.get<string>('CORS_ORIGIN') ?? '*';
    app.enableCors({
      origin: origin === '*' ? true : origin.split(',').map((s) => s.trim()),
    });

    await app.init();

    const admin = await prisma.user.findUnique({ where: { email: 'admin@volunex.local' } });
    if (admin) {
      await prisma.user.update({
        where: { id: admin.id },
        data: { passwordHash: await bcrypt.hash('admin123', 10) },
      });
    }
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health → 200, { ok: true }', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect((res: { body: { ok?: boolean } }) => {
        expect(res.body).toHaveProperty('ok', true);
      });
  });

  it('POST /auth/login (admin) → 200/201, accessToken and user', () => {
    return request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@volunex.local', password: 'admin123' })
      .expect((res) => expect([200, 201]).toContain(res.status))
      .expect((res: { body: Record<string, unknown> }) => {
        expect(res.body).toHaveProperty('accessToken');
        expect(res.body).toHaveProperty('user');
      });
  });

  it('POST /auth/request-password-reset → 200/201, { sent: true }', () => {
    return request(app.getHttpServer())
      .post('/auth/request-password-reset')
      .send({ email: 'admin@volunex.local' })
      .expect((res) => expect([200, 201]).toContain(res.status))
      .expect((res: { body: unknown }) => {
        expect(res.body).toEqual({ sent: true });
      });
  });

  it('POST /auth/reset-password with token → 200, { ok: true }; then login with new password', async () => {
    await request(app.getHttpServer())
      .post('/auth/request-password-reset')
      .send({ email: 'admin@volunex.local' })
      .expect((res) => expect([200, 201]).toContain(res.status));

    const row = await prisma.passwordResetToken.findFirst({
      where: { user: { email: 'admin@volunex.local' } },
      orderBy: { createdAt: 'desc' },
    });
    expect(row).not.toBeNull();
    const token = row!.token;
    const newPassword = 'newpass123';

    await request(app.getHttpServer())
      .post('/auth/reset-password')
      .send({ token, newPassword })
      .expect((res) => expect([200, 201]).toContain(res.status))
      .expect((res: { body: unknown }) => {
        expect(res.body).toEqual({ ok: true });
      });

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@volunex.local', password: 'admin123' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@volunex.local', password: newPassword })
      .expect((res) => expect([200, 201]).toContain(res.status))
      .expect((res: { body: Record<string, unknown> }) => {
        expect(res.body).toHaveProperty('accessToken');
      });

    await prisma.user.update({
      where: { email: 'admin@volunex.local' },
      data: {
        passwordHash: await bcrypt.hash('admin123', 10),
      },
    });
  }, 15000);
});
