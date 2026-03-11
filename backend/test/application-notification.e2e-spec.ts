import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import type { INestApplication } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { NotificationType } from '@prisma/client';
import { AppModule } from '../src/modules/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/modules/prisma/prisma.service';

describe('Application creates organizer notification (e2e)', () => {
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
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST apply creates application and notification for organizer', async () => {
    const volunteerEmail = 'volunteer@volunex.local';
    const volunteerPassword = 'VolunexVol2026!';
    const organizerEmail = 'organizer@volunex.local';
    const organizerPassword = 'VolunexOrg2026!';

    const loginOrg = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: organizerEmail, password: organizerPassword })
      .expect((res) => expect([200, 201]).toContain(res.status));
    const orgToken = (loginOrg.body as { accessToken?: string }).accessToken;
    const orgUser = (loginOrg.body as { user?: { id: string } }).user;
    expect(orgToken).toBeDefined();
    expect(orgUser?.id).toBeDefined();

    const orgMember = await prisma.orgMember.findFirst({ where: { userId: orgUser!.id } });
    if (!orgMember) throw new Error('Organizer has no organization in seed');
    const oppRes = await request(app.getHttpServer())
      .post('/opportunities')
      .set('Authorization', `Bearer ${orgToken}`)
      .send({
        title: 'E2E Test Opportunity',
        organizationId: orgMember.organizationId,
        organizationName: 'Test Org',
        description: 'Desc',
        category: 'Экология',
        type: 'Event',
        date: '2026-12-01',
        spotsTotal: 5,
      })
      .expect((res) => expect([200, 201]).toContain(res.status));
    const opportunityId = (oppRes.body as { id?: string }).id;
    expect(opportunityId).toBeDefined();

    const loginVol = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: volunteerEmail, password: volunteerPassword })
      .expect((res) => expect([200, 201]).toContain(res.status));
    const volToken = (loginVol.body as { accessToken?: string }).accessToken;
    expect(volToken).toBeDefined();

    const beforeCount = await prisma.notification.count({
      where: { userId: orgUser!.id, type: NotificationType.NEW_APPLICATION },
    });

    await request(app.getHttpServer())
      .post(`/opportunities/${opportunityId}/apply`)
      .set('Authorization', `Bearer ${volToken}`)
      .send({ method: 'ONE_CLICK' })
      .expect((res) => expect([200, 201]).toContain(res.status));

    const afterCount = await prisma.notification.count({
      where: { userId: orgUser!.id, type: NotificationType.NEW_APPLICATION },
    });
    expect(afterCount).toBe(beforeCount + 1);

    const notif = await prisma.notification.findFirst({
      where: { userId: orgUser!.id, type: NotificationType.NEW_APPLICATION },
      orderBy: { createdAt: 'desc' },
    });
    expect(notif).not.toBeNull();
    expect(notif!.title).toContain('E2E Test Opportunity');
    expect(notif!.link).toContain(`/org/opportunities/${opportunityId}/applicants`);
  }, 15000);
});
