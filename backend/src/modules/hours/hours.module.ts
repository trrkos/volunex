import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HoursController, CertificatesController } from './hours.controller';
import { HoursService } from './hours.service';
import { CertificatesService } from './certificates.service';
import { PdfService } from './pdf.service';
import { PrismaModule } from '../prisma/prisma.module';
import { BadgesModule } from '../badges/badges.module';
import { StreakModule } from '../../streak/streak.module';
import { SkillsModule } from '../skills/skills.module';
import { ChallengesModule } from '../challenges/challenges.module';

@Module({
  imports: [PrismaModule, BadgesModule, ConfigModule, StreakModule, SkillsModule, ChallengesModule],
  controllers: [HoursController, CertificatesController],
  providers: [HoursService, CertificatesService, PdfService],
  exports: [HoursService, CertificatesService],
})
export class HoursModule {}
