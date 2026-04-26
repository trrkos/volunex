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
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './modules/app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { LoggerService } from './common/logger/logger.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });
  app.useLogger(app.get(LoggerService));
  const config = app.get(ConfigService);

  const expressApp = app.getHttpAdapter().getInstance() as {
    set?: (key: string, value: unknown) => void;
  };
  expressApp.set?.('trust proxy', 1);
  app.useWebSocketAdapter(new IoAdapter(app));
  app.use(helmet());
  if (process.env.NODE_ENV === 'production' && config.get<string>('HTTPS_REDIRECT') !== 'false') {
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
        next();
        return;
      }
      res.redirect(308, `https://${req.headers.host}${req.originalUrl}`);
    });
  }
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());

  const corsOrigin = config.get<string>('CORS_ORIGIN');
  const logger = app.get(LoggerService);
  const allowedOrigins = (corsOrigin ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (process.env.NODE_ENV === 'production' && (allowedOrigins.length === 0 || allowedOrigins.includes('*'))) {
    throw new Error('CORS_ORIGIN must list explicit origins in production');
  }
  app.enableCors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      const allowAllDev = process.env.NODE_ENV !== 'production' && allowedOrigins.length === 0;
      if (allowAllDev || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`CORS origin not allowed: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Dobro API')
    .setDescription('Volunteering platform API')
    .setVersion('1.0')
    .addCookieAuth(
      'volunex_access_token',
      { type: 'apiKey', in: 'cookie', name: 'volunex_access_token' },
      'access-token',
    )
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const port = config.get<number>('PORT') ?? 3001;
  await app.listen(port);
  logger.log(`Dobro backend listening on http://localhost:${port}`, 'Bootstrap');
}

void bootstrap();
