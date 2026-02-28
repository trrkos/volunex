/**
 * Расширяемая точка для отправки писем «восстановление пароля».
 * По умолчанию в AuthModule зарегистрирована заглушка (лог в dev).
 * Для продакшена: создайте MailModule, реализуйте этот интерфейс и зарегистрируйте
 * провайдер с токеном PASSWORD_RESET_MAILER в AuthModule.
 */
export const PASSWORD_RESET_MAILER = Symbol('PASSWORD_RESET_MAILER');

export interface PasswordResetMailer {
  sendPasswordResetEmail(to: string, resetLink: string): Promise<void>;
}
