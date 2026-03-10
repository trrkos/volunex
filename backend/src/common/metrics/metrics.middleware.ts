import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { MetricsService } from './metrics.service';

@Injectable()
export class MetricsMiddleware implements NestMiddleware {
  constructor(private readonly metrics: MetricsService) {}

  use(req: Request, res: Response, next: NextFunction): void {
    const path = req.path || req.url?.split('?')[0] || '';
    if (path === '/metrics' || path === '/metrics/prometheus') {
      return next();
    }
    const start = Date.now();
    const route = req.route?.path ? `${req.method} ${req.baseUrl || ''}${req.route.path}` : `${req.method} ${path}`;
    res.on('finish', () => {
      const status = res.statusCode;
      const duration = Date.now() - start;
      this.metrics.record(route, status, duration);
    });
    next();
  }
}
