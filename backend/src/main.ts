import 'reflect-metadata';
import { config as loadEnv } from 'dotenv';
import path from 'path';

// Сначала из папки backend (относительно main.ts), затем из cwd (CommonJS: __dirname доступен)
const backendEnv = path.resolve(__dirname, '..', '.env');
loadEnv({ path: backendEnv });
if (!process.env.DATABASE_URL) loadEnv({ path: path.resolve(process.cwd(), '.env') });

import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './modules/app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { LoggerService } from './common/logger/logger.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });
  app.useLogger(app.get(LoggerService));
  const config = app.get(ConfigService);

  app.useWebSocketAdapter(new IoAdapter(app));
  app.use(helmet());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());

  const corsOrigin = config.get<string>('CORS_ORIGIN');
  const logger = app.get(LoggerService);
  if (process.env.NODE_ENV === 'production' && (!corsOrigin || corsOrigin === '*')) {
    logger.warn('WARNING: CORS_ORIGIN is not set or is wildcard in production!');
  }
  app.enableCors({
    origin:
      process.env.NODE_ENV === 'production'
        ? corsOrigin
        : (corsOrigin || '*'),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Volunex API')
    .setDescription('Volunteering platform API')
    .setVersion('1.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'access-token',
    )
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });

  const port = config.get<number>('PORT') ?? 3001;
  await app.listen(port);
  logger.log(`Volunex backend listening on http://localhost:${port}`, 'Bootstrap');
}

void bootstrap();
