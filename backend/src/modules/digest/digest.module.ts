import { Module } from '@nestjs/common';
import { MailModule } from '../mail/mail.module';
import { MlModule } from '../ml/ml.module';
import { OpportunitiesModule } from '../opportunities/opportunities.module';
import { DigestService } from './digest.service';
import { DigestController } from './digest.controller';
import { EmailLogService } from './email-log.service';

@Module({
  imports: [MailModule, MlModule, OpportunitiesModule],
  controllers: [DigestController],
  providers: [DigestService, EmailLogService],
  exports: [DigestService, EmailLogService],
})
export class DigestModule {}
