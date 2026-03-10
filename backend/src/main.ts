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

  const origin = config.get<string>('CORS_ORIGIN') ?? '*';
  const logger = app.get(LoggerService);
  if (config.get<string>('NODE_ENV') === 'production' && origin === '*') {
    logger.warn('CORS_ORIGIN is "*" in production. Consider setting CORS_ORIGIN to your frontend origin(s).', 'Bootstrap');
  }
  app.enableCors({
    origin: origin === '*' ? true : origin.split(',').map((s) => s.trim()),
  });

  const port = config.get<number>('PORT') ?? 3001;
  await app.listen(port);
  logger.log(`Volunex backend listening on http://localhost:${port}`, 'Bootstrap');
}

void bootstrap();
