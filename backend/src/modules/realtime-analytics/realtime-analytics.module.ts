import { Module } from '@nestjs/common';
import { RealtimeAnalyticsGateway } from './realtime-analytics.gateway';
import { RealtimeAnalyticsService } from './realtime-analytics.service';
import { PrismaModule } from '../prisma/prisma.module';
import { RedisModule } from '../redis/redis.module';
import { HealthModule } from '../health/health.module';
import { EventBusModule } from '../../common/event-bus/event-bus.module';

@Module({
  imports: [PrismaModule, RedisModule, HealthModule, EventBusModule],
  providers: [RealtimeAnalyticsGateway, RealtimeAnalyticsService],
  exports: [RealtimeAnalyticsService],
})
export class RealtimeAnalyticsModule {}
