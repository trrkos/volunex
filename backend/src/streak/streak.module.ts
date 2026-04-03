import { Module } from '@nestjs/common';
import { PrismaModule } from '../modules/prisma/prisma.module';
import { EventBusModule } from '../common/event-bus/event-bus.module';
import { BadgesModule } from '../modules/badges/badges.module';
import { StreakController } from './streak.controller';
import { StreakService } from './streak.service';

@Module({
  imports: [PrismaModule, EventBusModule, BadgesModule],
  controllers: [StreakController],
  providers: [StreakService],
  exports: [StreakService],
})
export class StreakModule {}
