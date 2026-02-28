import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';

import ru from './locales/ru.json';
import en from './locales/en.json';

const supportedLngs = ['ru', 'en'] as const;
export type AppLocale = (typeof supportedLngs)[number];

export function normalizeLocale(input?: string | null): AppLocale {
  const raw = (input ?? '').toLowerCase();
  if (raw.startsWith('ru')) return 'ru';
  if (raw.startsWith('en')) return 'en';
  return 'ru';
}

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      ru: { translation: ru },
      en: { translation: en },
    },
    fallbackLng: 'ru',
    supportedLngs: [...supportedLngs],
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      lookupLocalStorage: 'volunex_locale',
    },
    react: {
      useSuspense: false,
    },
  });

export default i18n;

