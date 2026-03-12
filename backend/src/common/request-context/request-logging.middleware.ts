import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { LoggerService } from '../logger/logger.service';

/** Logs each HTTP request: method, path, statusCode, duration, userId (if authenticated). */
@Injectable()
export class RequestLoggingMiddleware implements NestMiddleware {
  constructor(private readonly logger: LoggerService) {}

  use(req: Request, res: Response, next: NextFunction): void {
    const path = req.path || req.url?.split('?')[0] || '';
    if (path === '/health' || path === '/metrics' || path === '/metrics/prometheus') {
      return next();
    }
    const start = Date.now();
    res.on('finish', () => {
      const duration = Date.now() - start;
      const userId = (req as Request & { user?: { id?: string } }).user?.id;
      this.logger.log('HTTP request', 'Request', {
        method: req.method,
        path,
        statusCode: res.statusCode,
        duration,
        userId: userId ?? undefined,
      });
    });
    next();
  }
}
