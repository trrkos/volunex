const CATEGORY_LABELS_RU: Record<string, string> = {
  animals: 'Животные',
  children: 'Дети',
  culture: 'Культура',
  ecology: 'Экология',
  education: 'Образование',
  elderly: 'Пожилые',
  events: 'Мероприятия',
  event: 'Мероприятия',
  health: 'Здоровье',
  it: 'IT-помощь',
  medicine: 'Медицина',
  mentorship: 'Наставничество',
  online: 'Онлайн',
  remote: 'Онлайн',
  social: 'Социальная помощь',
  sport: 'Спорт',
  urban: 'Город',
};

const RUSSIAN_LABELS: Record<string, string> = {
  дети: 'Дети',
  животные: 'Животные',
  здоровье: 'Здоровье',
  культура: 'Культура',
  медицина: 'Медицина',
  мероприятия: 'Мероприятия',
  онлайн: 'Онлайн',
  образование: 'Образование',
  пожилые: 'Пожилые',
  'социальная помощь': 'Социальная помощь',
  спорт: 'Спорт',
  экология: 'Экология',
};

function humanizeCategory(value: string): string {
  const cleaned = value.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Доброе дело';
  return cleaned.charAt(0).toLocaleUpperCase('ru-RU') + cleaned.slice(1);
}

export function formatCategoryLabel(value?: string | null): string {
  const raw = (value ?? '').trim();
  if (!raw) return 'Доброе дело';

  const lower = raw.toLocaleLowerCase('ru-RU');
  if (RUSSIAN_LABELS[lower]) return RUSSIAN_LABELS[lower];

  const normalized = lower.replace(/[\s_]+/g, '-');
  return CATEGORY_LABELS_RU[normalized] ?? humanizeCategory(raw);
}

export function formatCategoryLabelLower(value?: string | null): string {
  const label = formatCategoryLabel(value);
  if (label === 'IT-помощь') return label;
  return label.toLocaleLowerCase('ru-RU');
}
