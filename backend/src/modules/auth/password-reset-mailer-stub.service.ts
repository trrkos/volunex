import { Injectable } from '@nestjs/common';
import type { PasswordResetMailer } from './password-reset-mailer.interface';

/**
 * Заглушка: в development логирует ссылку в консоль.
 * Подключите реальный MailService и зарегистрируйте его как PASSWORD_RESET_MAILER в AuthModule.
 */
@Injectable()
export class PasswordResetMailerStubService implements PasswordResetMailer {
  async sendPasswordResetEmail(to: string, resetLink: string): Promise<void> {
    if (process.env.NODE_ENV === 'development') {
      // eslint-disable-next-line no-console
      console.log(`[password-reset] To: ${to} → ${resetLink}`);
    }
  }
}
