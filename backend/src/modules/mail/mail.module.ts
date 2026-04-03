import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NodemailerPasswordResetMailerService } from './nodemailer-password-reset-mailer.service';
import { MailService } from './mail.service';

@Module({
  imports: [ConfigModule],
  providers: [NodemailerPasswordResetMailerService, MailService],
  exports: [NodemailerPasswordResetMailerService, MailService],
})
export class MailModule {}
