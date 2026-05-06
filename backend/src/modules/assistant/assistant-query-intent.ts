import { formatCategoryLabel } from '../../common/category-labels';

export type AssistantQueryFormat = 'online' | 'offline' | 'weekend' | 'evening' | 'no_experience';

export interface AssistantQueryIntent {
  requestedCity: string | null;
  requestedCategories: string[];
  requestedFormat: AssistantQueryFormat | null;
  isWeakQuery: boolean;
}

export interface AssistantIntentHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AssistantIntentMergeResult {
  message: string;
  intent: AssistantQueryIntent;
  mergedFromHistory: boolean;
}

interface AssistantConversationIntentState {
  requestedCity: string | null;
  requestedCategories: string[];
  requestedFormat: AssistantQueryFormat | null;
}

export interface IntentOpportunityLike {
  title: string;
  description: string;
  category: string;
  tags?: string[];
  location?: string | null;
  type?: string | null;
  date?: string | null;
}

const CITY_PATTERNS: Array<{ city: string; patterns: RegExp[] }> = [
  {
    city: 'Москва',
    patterns: [/(^|[\s,.;!?])(?:в|по)?\s*москв[аеуы](?=$|[\s,.;!?])/u],
  },
  {
    city: 'Санкт-Петербург',
    patterns: [/(^|[\s,.;!?])(?:в|по)?\s*(?:санкт[-\s]?петербург(?:е)?|питер(?:е)?|спб)(?=$|[\s,.;!?])/u],
  },
  {
    city: 'Казань',
    patterns: [/(^|[\s,.;!?])(?:в|по)?\s*казан[ьи](?=$|[\s,.;!?])/u],
  },
  {
    city: 'Екатеринбург',
    patterns: [/(^|[\s,.;!?])(?:в|по)?\s*екатеринбург(?:е)?(?=$|[\s,.;!?])/u],
  },
  {
    city: 'Новосибирск',
    patterns: [/(^|[\s,.;!?])(?:в|по)?\s*новосибирск(?:е)?(?=$|[\s,.;!?])/u],
  },
];

const CATEGORY_SYNONYMS: Record<string, string[]> = {
  animals: [
    'животные',
    'животным',
    'собак',
    'собакам',
    'кошек',
    'кошкам',
    'приют',
    'питомцы',
    'бездомные животные',
  ],
  ecology: [
    'экология',
    'экологии',
    'экологию',
    'экологический',
    'эко',
    'субботник',
    'уборка',
    'мусор',
    'парк',
    'раздельный сбор',
    'деревья',
    'берег',
    'природа',
  ],
  children: [
    'дети',
    'детям',
    'ребенку',
    'ребенка',
    'ребенок',
    'ребята',
    'школьники',
    'школьникам',
    'школьников',
    'школьный',
    'школьная',
    'школьное',
    'школьные',
    'ученики',
    'ученикам',
    'учеников',
    'подростки',
    'подросткам',
    'подростков',
    'наставничество',
    'кружок',
    'кружки',
    'детский',
    'детская',
    'детское',
    'уроки',
    'образование детям',
  ],
  elderly: [
    'пожилые',
    'пожилым',
    'пенсионеры',
    'пенсионерам',
    'старики',
    'одинокие пожилые',
    'бабушки',
    'дедушки',
  ],
  health: [
    'здоровье',
    'больница',
    'пациенты',
    'донор',
    'донорство',
    'поликлиника',
    'забег здоровья',
  ],
  medicine: [
    'медицина',
    'больница',
    'пациенты',
    'донор',
    'донорство',
    'поликлиника',
    'забег здоровья',
  ],
  education: [
    'обучение',
    'образование',
    'учеба',
    'учебе',
    'учебой',
    'учебу',
    'учебный',
    'наставник',
    'наставничество',
    'ментор',
    'менторство',
    'уроки',
    'уроками',
    'домашние задания',
    'домашка',
    'дз',
    'репетиторство',
    'репетитор',
    'математика',
    'английский',
    'школьникам',
    'ученикам',
    'подросткам',
    'лекция',
  ],
  culture: [
    'культура',
    'музей',
    'фестиваль',
    'экскурсия',
    'театр',
    'выставка',
  ],
  sport: [
    'спорт',
    'спортивный',
    'забег',
    'матч',
    'турнир',
    'тренировка',
  ],
  social: [
    'помощь семьям',
    'гуманитарная помощь',
    'продукты',
    'вещи',
    'склад',
    'социальная помощь',
  ],
  online: [
    'онлайн',
    'дистанционно',
    'удаленно',
    'удаленно',
    'из дома',
  ],
};

const FORMAT_SYNONYMS: Record<AssistantQueryFormat, string[]> = {
  online: ['онлайн', 'удаленно', 'удаленно', 'дистанционно', 'из дома'],
  offline: ['очно', 'офлайн', 'на месте'],
  weekend: ['на выходных', 'выходные', 'суббота', 'воскресенье'],
  evening: ['вечером', 'после учебы', 'после работы'],
  no_experience: ['без опыта', 'новичок', 'первый раз'],
};

const WEAK_QUERY_PATTERNS = [
  /^что\s*то$/u,
  /^что-то$/u,
  /^что-нибудь$/u,
  /^что нибудь$/u,
  /^любой проект$/u,
  /^любой$/u,
  /^не знаю$/u,
  /^что есть$/u,
  /^что-нибудь есть$/u,
  /^что нибудь есть$/u,
];

const GENERIC_QUERY_TERMS = new Set([
  'хочу',
  'помочь',
  'помощь',
  'помогать',
  'проект',
  'проекты',
  'проектов',
  'возможность',
  'возможности',
  'волонтер',
  'волонтерство',
  'волонтерства',
  'волонтёр',
  'волонтёрство',
  'волонтёрства',
  'есть',
  'что',
  'любой',
  'любые',
  'не',
  'знаю',
  'найти',
  'показать',
  'подобрать',
]);

export function normalizeIntentText(value: string): string {
  return value
    .toLocaleLowerCase('ru-RU')
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractAssistantQueryIntent(message: string): AssistantQueryIntent {
  const normalized = normalizeIntentText(message);
  const requestedCity = extractRequestedCity(normalized);
  const requestedCategories = extractRequestedCategories(normalized);
  const requestedFormat = extractRequestedFormat(normalized);
  const meaningfulTokens = tokenizeIntentText(normalized).filter((term) => !GENERIC_QUERY_TERMS.has(term));
  const explicitWeak = WEAK_QUERY_PATTERNS.some((pattern) => pattern.test(normalized));
  const hasStructuralIntent = !!requestedCity || requestedCategories.length > 0 || !!requestedFormat;

  return {
    requestedCity,
    requestedCategories,
    requestedFormat,
    isWeakQuery: explicitWeak || (!hasStructuralIntent && meaningfulTokens.length < 2),
  };
}

export function mergeAssistantQueryIntentWithHistory(
  message: string,
  intent: AssistantQueryIntent,
  history: AssistantIntentHistoryMessage[] = [],
): AssistantIntentMergeResult {
  const previous = buildConversationIntentState(history);
  if (!previous || !shouldMergeWithConversationState(message, intent, previous)) {
    return { message, intent, mergedFromHistory: false };
  }

  const currentHasTopic = hasExplicitTopicCategory(intent);
  const requestedCategories = currentHasTopic
    ? intent.requestedCategories
    : previous.requestedCategories;
  const requestedCity = intent.requestedCity ?? previous.requestedCity;
  const requestedFormat = intent.requestedFormat ?? (currentHasTopic ? null : previous.requestedFormat);
  const mergedIntent: AssistantQueryIntent = {
    requestedCity,
    requestedCategories,
    requestedFormat,
    isWeakQuery: false,
  };

  return {
    message: buildMergedIntentMessage(message, mergedIntent),
    intent: mergedIntent,
    mergedFromHistory: true,
  };
}

export function hasStructuredIntent(intent: AssistantQueryIntent): boolean {
  return !!intent.requestedCity || intent.requestedCategories.length > 0 || !!intent.requestedFormat;
}

export function categorySearchTerms(categories: string[]): string[] {
  return uniqueNormalized(
    categories.flatMap((category) => [category, ...(CATEGORY_SYNONYMS[category] ?? [])]),
  );
}

export function formatSearchTerms(format: AssistantQueryFormat | null): string[] {
  return format ? uniqueNormalized(FORMAT_SYNONYMS[format] ?? []) : [];
}

export function intentSearchTerms(message: string, intent: AssistantQueryIntent): string[] {
  const city = intent.requestedCity ? normalizeIntentText(intent.requestedCity) : null;
  const cityStems = city ? cityStemTerms(city) : [];
  const formatTerms = formatSearchTerms(intent.requestedFormat);
  const terms = [
    ...tokenizeIntentText(message),
    ...categorySearchTerms(intent.requestedCategories),
    ...formatTerms,
  ];

  return uniqueNormalized(terms)
    .filter((term) => term.length > 2)
    .filter((term) => !GENERIC_QUERY_TERMS.has(term))
    .filter((term) => !cityStems.some((stem) => term.includes(stem)));
}

export function formatIntentCategoryList(categories: string[]): string {
  return categories.map((category) => formatCategoryLabel(category)).join(', ');
}

export function opportunityMatchesAssistantIntent(
  opportunity: IntentOpportunityLike,
  intent: AssistantQueryIntent,
): boolean {
  if (intent.requestedCity && !matchesCity(opportunity, intent.requestedCity)) {
    return false;
  }
  if (intent.requestedCategories.length > 0 && !matchesCategory(opportunity, intent.requestedCategories)) {
    return false;
  }
  if (intent.requestedFormat && !matchesFormat(opportunity, intent.requestedFormat)) {
    return false;
  }
  return true;
}

export function opportunityHasExactRequestedCategory(
  opportunity: IntentOpportunityLike,
  intent: AssistantQueryIntent,
): boolean {
  return intent.requestedCategories.includes(normalizeIntentText(opportunity.category));
}

export function scoreOpportunityForIntent(
  opportunity: IntentOpportunityLike,
  intent: AssistantQueryIntent,
  terms: string[],
): number {
  const haystack = opportunityHaystack(opportunity);
  const tags = (opportunity.tags ?? []).map(normalizeIntentText);
  const category = normalizeIntentText(opportunity.category);
  let score = 0;

  if (intent.requestedCity && matchesCity(opportunity, intent.requestedCity)) score += 2;

  for (const requestedCategory of intent.requestedCategories) {
    if (category === requestedCategory) score += 10;
    for (const term of categorySearchTerms([requestedCategory])) {
      if (tags.some((tag) => tag.includes(term))) score += 4;
      if (haystack.includes(term)) score += 3;
    }
  }

  if (intent.requestedFormat && matchesFormat(opportunity, intent.requestedFormat)) score += 4;

  for (const term of terms.slice(0, 12)) {
    if (haystack.includes(term)) score += 1;
  }

  return score;
}

function extractRequestedCity(normalized: string): string | null {
  for (const cityPattern of CITY_PATTERNS) {
    if (cityPattern.patterns.some((pattern) => pattern.test(normalized))) {
      return cityPattern.city;
    }
  }
  return null;
}

function buildConversationIntentState(history: AssistantIntentHistoryMessage[]): AssistantConversationIntentState | null {
  const state: AssistantConversationIntentState = {
    requestedCity: null,
    requestedCategories: [],
    requestedFormat: null,
  };

  for (const item of history) {
    if (item.role !== 'user') continue;

    const content = item.content.trim();
    if (!content) continue;

    const intent = extractAssistantQueryIntent(content);
    if (intent.requestedCity) {
      state.requestedCity = intent.requestedCity;
    }
    if (hasExplicitTopicCategory(intent)) {
      state.requestedCategories = intent.requestedCategories;
    }
    if (intent.requestedFormat) {
      state.requestedFormat = intent.requestedFormat;
    }
  }

  if (!state.requestedCity && state.requestedCategories.length === 0 && !state.requestedFormat) {
    return null;
  }

  return state;
}

function shouldMergeWithConversationState(
  message: string,
  intent: AssistantQueryIntent,
  previous: AssistantConversationIntentState,
): boolean {
  const currentHasTopic = hasExplicitTopicCategory(intent);

  if (currentHasTopic && !intent.requestedCity && !!previous.requestedCity) {
    return true;
  }

  if (intent.requestedCity && previous.requestedCategories.length > 0 && !currentHasTopic) {
    return !hasNonSlotMeaningfulTerms(message, intent);
  }

  if (intent.requestedFormat && !currentHasTopic && (previous.requestedCategories.length > 0 || !!previous.requestedCity)) {
    return !hasNonSlotMeaningfulTerms(message, intent);
  }

  return false;
}

function hasExplicitTopicCategory(intent: AssistantQueryIntent): boolean {
  return intent.requestedCategories.some((category) => {
    if (category === 'online' && intent.requestedFormat === 'online') return false;
    return true;
  });
}

function hasNonSlotMeaningfulTerms(message: string, intent: AssistantQueryIntent): boolean {
  const slotTerms = new Set<string>();

  if (intent.requestedCity) {
    cityStemTerms(normalizeIntentText(intent.requestedCity)).forEach((term) => slotTerms.add(term));
  }

  if (intent.requestedFormat) {
    formatSearchTerms(intent.requestedFormat)
      .flatMap(tokenizeIntentText)
      .forEach((term) => slotTerms.add(term));
  }

  return tokenizeIntentText(message)
    .filter((term) => term.length > 2)
    .filter((term) => !GENERIC_QUERY_TERMS.has(term))
    .some((term) => !Array.from(slotTerms).some((slot) => term === slot || term.includes(slot) || slot.includes(term)));
}

function buildMergedIntentMessage(originalMessage: string, intent: AssistantQueryIntent): string {
  const parts = [
    intent.requestedCategories.length > 0 ? formatIntentCategoryList(intent.requestedCategories) : null,
    intent.requestedCity ? `в ${intent.requestedCity}` : null,
    formatIntentPhrase(intent.requestedFormat),
  ].filter((part): part is string => !!part);

  return parts.length > 0 ? parts.join(' ') : originalMessage;
}

function formatIntentPhrase(format: AssistantQueryFormat | null): string | null {
  if (!format) return null;
  if (format === 'weekend') return 'на выходных';
  if (format === 'evening') return 'вечером';
  if (format === 'online') return 'онлайн';
  if (format === 'offline') return 'очно';
  if (format === 'no_experience') return 'без опыта';
  return null;
}

function extractRequestedCategories(normalized: string): string[] {
  const categories: string[] = [];
  for (const [category, synonyms] of Object.entries(CATEGORY_SYNONYMS)) {
    if (synonyms.some((term) => hasPhrase(normalized, term))) {
      categories.push(category);
    }
  }

  if (categories.includes('medicine') && !categories.includes('health')) categories.push('health');
  if (categories.includes('health') && !categories.includes('medicine')) categories.push('medicine');
  if (categories.includes('children') && !categories.includes('education')) categories.push('education');

  return Array.from(new Set(categories));
}

function extractRequestedFormat(normalized: string): AssistantQueryFormat | null {
  const order: AssistantQueryFormat[] = ['online', 'weekend', 'evening', 'no_experience', 'offline'];
  for (const format of order) {
    if (FORMAT_SYNONYMS[format].some((term) => hasPhrase(normalized, term))) {
      return format;
    }
  }
  return null;
}

function matchesCity(opportunity: IntentOpportunityLike, city: string): boolean {
  const location = normalizeIntentText(opportunity.location ?? '');
  return location.includes(normalizeIntentText(city));
}

function matchesCategory(opportunity: IntentOpportunityLike, categories: string[]): boolean {
  const category = normalizeIntentText(opportunity.category);
  if (categories.some((requestedCategory) => category === requestedCategory)) return true;

  const haystack = opportunityHaystack(opportunity);
  return categorySearchTerms(categories).some((term) => haystack.includes(term));
}

function matchesFormat(opportunity: IntentOpportunityLike, format: AssistantQueryFormat): boolean {
  if (format === 'online' && normalizeIntentText(opportunity.type ?? '') === 'remote') {
    return true;
  }
  if (format === 'weekend' && isWeekendDate(opportunity.date)) {
    return true;
  }

  const haystack = opportunityHaystack(opportunity);
  return formatSearchTerms(format).some((term) => haystack.includes(term));
}

function isWeekendDate(date: string | null | undefined): boolean {
  if (!date) return false;
  const parsed = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  const day = parsed.getUTCDay();
  return day === 0 || day === 6;
}

function opportunityHaystack(opportunity: IntentOpportunityLike): string {
  return [
    opportunity.title,
    opportunity.description,
    opportunity.category,
    opportunity.location ?? '',
    opportunity.type ?? '',
    ...(opportunity.tags ?? []),
  ]
    .join(' ')
    .toLocaleLowerCase('ru-RU')
    .replace(/ё/g, 'е');
}

function hasPhrase(normalized: string, phrase: string): boolean {
  const normalizedPhrase = normalizeIntentText(phrase);
  if (normalizedPhrase.length <= 3 && /^[\p{L}\p{N}-]+$/u.test(normalizedPhrase)) {
    return new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(normalizedPhrase)}(?=$|[^\\p{L}\\p{N}])`, 'u').test(normalized);
  }
  return normalized.includes(normalizedPhrase);
}

function tokenizeIntentText(value: string): string[] {
  return normalizeIntentText(value)
    .split(/\s+/)
    .map((term) => term.replace(/[^\p{L}\p{N}-]+/gu, '').trim())
    .filter(Boolean);
}

function uniqueNormalized(values: string[]): string[] {
  return Array.from(new Set(values.map(normalizeIntentText).filter(Boolean)));
}

function cityStemTerms(city: string): string[] {
  if (city.includes('москв')) return ['москв', 'моск'];
  if (city.includes('казан')) return ['казан'];
  if (city.includes('санкт') || city.includes('петербург')) return ['санкт', 'петербург', 'питер', 'спб'];
  if (city.includes('екатеринбург')) return ['екатеринбург'];
  if (city.includes('новосибирск')) return ['новосибирск'];
  return [city];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
