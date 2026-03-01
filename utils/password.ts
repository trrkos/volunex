/** Требования: минимум 10 символов, хотя бы одна буква и одна цифра. */
const PASSWORD_PATTERN = /^(?=.*[0-9])(?=.*[a-zA-Zа-яА-ЯёЁ]).{10,}$/;

/** Ключ локализации для сообщения об ошибке. */
export const PASSWORD_RULES_KEY = 'auth.passwordRules';

export function validatePassword(password: string): string | null {
  if (password.length < 10) return PASSWORD_RULES_KEY;
  if (!PASSWORD_PATTERN.test(password)) return PASSWORD_RULES_KEY;
  return null;
}
