import { Module } from '@nestjs/common';
import { HoursController, CertificatesController } from './hours.controller';
import { HoursService } from './hours.service';
import { CertificatesService } from './certificates.service';
import { PrismaModule } from '../prisma/prisma.module';
import { BadgesModule } from '../badges/badges.module';

@Module({
  imports: [PrismaModule, BadgesModule],
  controllers: [HoursController, CertificatesController],
  providers: [HoursService, CertificatesService],
  exports: [HoursService, CertificatesService],
})
export class HoursModule {}
