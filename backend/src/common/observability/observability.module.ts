import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { RequestContextMiddleware } from '../request-context/request-context.middleware';
import { RequestLoggingMiddleware } from '../request-context/request-logging.middleware';
import { LoggerService } from '../logger/logger.service';
import { MetricsService } from '../metrics/metrics.service';
import { MetricsController } from '../metrics/metrics.controller';
import { MetricsMiddleware } from '../metrics/metrics.middleware';

@Module({
  controllers: [MetricsController],
  providers: [LoggerService, MetricsService, MetricsMiddleware, RequestLoggingMiddleware],
  exports: [LoggerService, MetricsService],
})
export class ObservabilityModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestContextMiddleware).forRoutes('*');
    consumer.apply(MetricsMiddleware).forRoutes('*');
    consumer.apply(RequestLoggingMiddleware).forRoutes('*');
  }
}
