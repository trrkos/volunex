import { Controller, Get, Header } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { MetricsService } from './metrics.service';

@Controller()
@SkipThrottle()
export class MetricsController {
  constructor(private readonly metrics: MetricsService) {}

  @Get('metrics')
  @Header('Content-Type', 'application/json')
  getJson(): ReturnType<MetricsService['getSnapshot']> {
    return this.metrics.getSnapshot();
  }

  @Get('metrics/prometheus')
  @Header('Content-Type', 'text/plain; charset=utf-8')
  getPrometheus(): string {
    return this.metrics.getPrometheus();
  }
}
