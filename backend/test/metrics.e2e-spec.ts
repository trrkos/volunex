import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/modules/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('Metrics (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    const config = app.get(ConfigService);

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

  it('GET /metrics returns 200 with uptimeSeconds and requests', () => {
    return request(app.getHttpServer())
      .get('/metrics')
      .expect(200)
      .expect('Content-Type', /application\/json/)
      .expect((res: { body: { uptimeSeconds?: number; requests?: unknown } }) => {
        expect(res.body).toHaveProperty('uptimeSeconds');
        expect(typeof res.body.uptimeSeconds).toBe('number');
        expect(res.body).toHaveProperty('requests');
        expect(typeof res.body.requests).toBe('object');
      });
  });

  it('GET /metrics/prometheus returns 200 with text content', () => {
    return request(app.getHttpServer())
      .get('/metrics/prometheus')
      .expect(200)
      .expect('Content-Type', /text\/plain/)
      .expect((res: { text: string }) => {
        expect(res.text).toContain('volunex_uptime_seconds');
      });
  });
});
