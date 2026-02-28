import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NodemailerPasswordResetMailerService } from './nodemailer-password-reset-mailer.service';

@Module({
  imports: [ConfigModule],
  providers: [NodemailerPasswordResetMailerService],
  exports: [NodemailerPasswordResetMailerService],
})
export class MailModule {}
