import { Injectable, Logger } from '@nestjs/common';
import type { PasswordResetMailer } from './password-reset-mailer.interface';

/**
 * Fallback mailer used when SMTP_HOST is not configured.
 * Logs the reset link to console so the link is reachable during development
 * or in environments without email delivery.
 */
@Injectable()
export class PasswordResetMailerStubService implements PasswordResetMailer {
  private readonly logger = new Logger('PasswordReset');

  async sendPasswordResetEmail(to: string, resetLink: string): Promise<void> {
    this.logger.warn(
      `SMTP not configured — password reset link NOT sent by email.\n` +
        `  To : ${to}\n` +
        `  Link: ${resetLink}`,
    );
  }
}
