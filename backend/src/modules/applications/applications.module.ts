import { Module } from '@nestjs/common';
import { ApplicationsController } from './applications.controller';
import { ApplicationsService } from './applications.service';
import { PrismaModule } from '../prisma/prisma.module';
import { EventBusModule } from '../../common/event-bus/event-bus.module';
import { MlModule } from '../ml/ml.module';
import { BadgesModule } from '../badges/badges.module';

@Module({
  imports: [PrismaModule, EventBusModule, MlModule, BadgesModule],
  controllers: [ApplicationsController],
  providers: [ApplicationsService],
  exports: [ApplicationsService],
})
export class ApplicationsModule {}
