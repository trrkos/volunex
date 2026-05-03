const CATEGORY_LABELS_RU: Record<string, string> = {
  ECOLOGY: 'Экология',
  CHILDREN: 'Дети',
  ANIMALS: 'Животные',
  HEALTH: 'Здоровье',
  URBAN: 'Город',
  SOCIAL: 'Социальная помощь',
  ELDERLY: 'Пожилые',
  EDUCATION: 'Образование',
  CULTURE: 'Культура',
  SPORT: 'Спорт',
  IT: 'IT-помощь',
  MENTORSHIP: 'Наставничество',
  REMOTE: 'Удалённо',
  LONG_TERM: 'Долгосрочно',
  LONGTERM: 'Долгосрочно',
  'LONG-TERM': 'Долгосрочно',
  EVENT: 'Событие',
};

const RUSSIAN_CATEGORY_LABELS: Record<string, string> = {
  экология: 'Экология',
  дети: 'Дети',
  животные: 'Животные',
  медицина: 'Здоровье',
  здоровье: 'Здоровье',
  город: 'Город',
  городское: 'Город',
  социальное: 'Социальная помощь',
  'социальная помощь': 'Социальная помощь',
  пожилые: 'Пожилые',
  образование: 'Образование',
  культура: 'Культура',
  'помощь голодающим': 'Помощь голодающим',
  спорт: 'Спорт',
  искусство: 'Искусство',
  наставничество: 'Наставничество',
  менторство: 'Наставничество',
};

export const getCategoryLabel = (value?: string | null): string => {
  const raw = (value ?? '').trim();
  if (!raw) return 'Доброе дело';

  const lower = raw.toLocaleLowerCase('ru-RU');
  if (RUSSIAN_CATEGORY_LABELS[lower]) return RUSSIAN_CATEGORY_LABELS[lower];

  const normalized = raw.replace(/[_\s]+/g, '-').toLocaleUpperCase('en-US');
  return CATEGORY_LABELS_RU[normalized] ?? raw;
};
