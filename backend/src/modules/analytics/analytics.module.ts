import { Module } from '@nestjs/common';
import {
  AnalyticsEventsController,
  AnalyticsAdminController,
  AnalyticsOrganizerController,
  AnalyticsAbController,
} from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { PrismaModule } from '../prisma/prisma.module';
import { MlModule } from '../ml/ml.module';

@Module({
  imports: [PrismaModule, MlModule],
  controllers: [
    AnalyticsEventsController,
    AnalyticsAdminController,
    AnalyticsOrganizerController,
    AnalyticsAbController,
  ],
  providers: [AnalyticsService],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
