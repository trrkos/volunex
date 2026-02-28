import { Module } from '@nestjs/common';
import { OrgVerificationController } from './org-verification.controller';
import { OrgVerificationService } from './org-verification.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [OrgVerificationController],
  providers: [OrgVerificationService],
  exports: [OrgVerificationService],
})
export class OrgVerificationModule {}
