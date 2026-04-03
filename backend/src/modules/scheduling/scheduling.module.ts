import { Module } from '@nestjs/common';
import { SchedulingController } from './scheduling.controller';
import { SchedulingService } from './scheduling.service';
import { PrismaModule } from '../prisma/prisma.module';
import { MlModule } from '../ml/ml.module';

@Module({
  imports: [PrismaModule, MlModule],
  controllers: [SchedulingController],
  providers: [SchedulingService],
})
export class SchedulingModule {}
