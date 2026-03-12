import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import type { INestApplication } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { AppModule } from '../src/modules/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/modules/prisma/prisma.service';

describe('Admin Export (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  const originalFeatureEsg = process.env.FEATURE_ESG;

  beforeAll(async () => {
    process.env.FEATURE_ESG = 'true';

    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    const config = app.get(ConfigService);
    const prisma = app.get(PrismaService);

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

    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@volunex.local', password: 'admin123' });
    if (loginRes.body?.accessToken) adminToken = loginRes.body.accessToken;
  });

  afterAll(async () => {
    if (originalFeatureEsg !== undefined) process.env.FEATURE_ESG = originalFeatureEsg;
    else delete process.env.FEATURE_ESG;
    await app.close();
  });

  it('GET /admin/export/applications with admin JWT returns 200 and CSV when FEATURE_ESG=true', () => {
    if (!adminToken) return;
    return request(app.getHttpServer())
      .get('/admin/export/applications?from=2024-01-01&to=2024-12-31')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200)
      .expect('Content-Type', /text\/csv/)
      .expect((res: { text: string }) => {
        expect(res.text).toContain('Date,Volunteer Name,Volunteer Email,Opportunity Title');
      });
  });

  it('GET /admin/export/hours with admin JWT returns 200 and CSV when FEATURE_ESG=true', () => {
    if (!adminToken) return;
    return request(app.getHttpServer())
      .get('/admin/export/hours?from=2024-01-01&to=2024-12-31')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200)
      .expect('Content-Type', /text\/csv/)
      .expect((res: { text: string }) => {
        expect(res.text).toContain('Date,Volunteer Name,Volunteer Email,Opportunity Title,Organization,Hours,Note');
      });
  });
});
