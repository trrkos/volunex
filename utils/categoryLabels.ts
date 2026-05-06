const CATEGORY_LABELS_RU: Record<string, string> = {
  ANIMALS: 'Животные',
  CHILDREN: 'Дети',
  CULTURE: 'Культура',
  ECOLOGY: 'Экология',
  EDUCATION: 'Образование',
  ELDERLY: 'Пожилые',
  EVENT: 'Мероприятия',
  EVENTS: 'Мероприятия',
  HEALTH: 'Здоровье',
  IT: 'IT-помощь',
  LONG_TERM: 'Долгосрочно',
  LONGTERM: 'Долгосрочно',
  'LONG-TERM': 'Долгосрочно',
  MEDICINE: 'Медицина',
  MENTORSHIP: 'Наставничество',
  ONLINE: 'Онлайн',
  REMOTE: 'Онлайн',
  SOCIAL: 'Социальная помощь',
  SPORT: 'Спорт',
  URBAN: 'Город',
};

const RUSSIAN_CATEGORY_LABELS: Record<string, string> = {
  дети: 'Дети',
  животные: 'Животные',
  здоровье: 'Здоровье',
  искусство: 'Искусство',
  культура: 'Культура',
  медицина: 'Медицина',
  менторство: 'Наставничество',
  мероприятия: 'Мероприятия',
  наставничество: 'Наставничество',
  образование: 'Образование',
  онлайн: 'Онлайн',
  пожилые: 'Пожилые',
  'помощь голодающим': 'Помощь голодающим',
  'социальная помощь': 'Социальная помощь',
  социальное: 'Социальная помощь',
  спорт: 'Спорт',
  удаленно: 'Онлайн',
  удалённо: 'Онлайн',
  экология: 'Экология',
};

const humanizeCategory = (value: string): string => {
  const cleaned = value.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Доброе дело';
  return cleaned.charAt(0).toLocaleUpperCase('ru-RU') + cleaned.slice(1);
};

export const getCategoryLabel = (value?: string | null): string => {
  const raw = (value ?? '').trim();
  if (!raw) return 'Доброе дело';

  const lower = raw.toLocaleLowerCase('ru-RU');
  if (RUSSIAN_CATEGORY_LABELS[lower]) return RUSSIAN_CATEGORY_LABELS[lower];

  const normalized = raw.replace(/[\s_]+/g, '-').toLocaleUpperCase('en-US');
  return CATEGORY_LABELS_RU[normalized] ?? humanizeCategory(raw);
};
