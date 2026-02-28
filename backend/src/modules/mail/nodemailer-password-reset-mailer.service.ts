import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { PasswordResetMailer } from '../auth/password-reset-mailer.interface';

function isSmtpConfigured(config: ConfigService): boolean {
  const host = config.get<string>('SMTP_HOST');
  const from = config.get<string>('MAIL_FROM');
  return Boolean(host?.trim() || from?.trim());
}

@Injectable()
export class NodemailerPasswordResetMailerService implements PasswordResetMailer {
  private readonly logger = new Logger(NodemailerPasswordResetMailerService.name);

  constructor(private readonly config: ConfigService) {}

  async sendPasswordResetEmail(to: string, resetLink: string): Promise<void> {
    if (!isSmtpConfigured(this.config)) {
      this.logger.warn('SMTP not configured; skipping send.');
      return;
    }
    const from = this.config.get<string>('MAIL_FROM') ?? 'noreply@volunex.local';
    const transport = nodemailer.createTransport({
      host: this.config.get<string>('SMTP_HOST'),
      port: this.config.get<number>('SMTP_PORT') ?? 587,
      secure: this.config.get<string>('SMTP_SECURE') === 'true',
      auth:
        this.config.get<string>('SMTP_USER') && this.config.get<string>('SMTP_PASS')
          ? {
              user: this.config.get<string>('SMTP_USER'),
              pass: this.config.get<string>('SMTP_PASS'),
            }
          : undefined,
    });
    const subject = 'Восстановление пароля';
    const html = `Перейдите по ссылке для сброса пароля: <a href="${resetLink}">${resetLink}</a>`;
    const text = `Перейдите по ссылке для сброса пароля: ${resetLink}`;
    try {
      await transport.sendMail({ from, to, subject, html, text });
    } catch (err) {
      this.logger.error(err instanceof Error ? err.message : String(err), 'Password reset email send failed');
    }
  }
}
