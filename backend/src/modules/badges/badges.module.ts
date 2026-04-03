import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { BadgesController } from './badges.controller';
import { BadgesService } from './badges.service';
import { BadgeEvaluatorService } from './badge-evaluator.service';

@Module({
  imports: [PrismaModule],
  controllers: [BadgesController],
  providers: [BadgesService, BadgeEvaluatorService],
  exports: [BadgesService, BadgeEvaluatorService],
})
export class BadgesModule {}
