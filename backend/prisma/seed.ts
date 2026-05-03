import {
  PrismaClient,
  UserRole,
  UserStatus,
  ApplicationStatus,
  OpportunityType,
  OrgMemberRole,
  HourEntryStatus,
  ReviewTargetType,
  Prisma,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const DEFAULT_CATEGORIES = [
  'ecology',
  'children',
  'animals',
  'elderly',
  'health',
  'urban',
  'education',
  'culture',
  'social',
  'sport',
  'it',
  'mentorship',
];

const DEFAULT_MODERATION_SETTINGS = {
  slaHours: 24,
  reportReasons: ['spam', 'offensive', 'misleading', 'other'],
  resolveReasons: ['no_violation', 'content_removed', 'user_warned', 'other'],
  rejectReasons: ['invalid_report', 'duplicate', 'other'],
  noteTemplates: ['default_resolve', 'default_reject', 'warning'],
};

const DEMO_ONBOARDING_SETTINGS = {
  onboarding: {
    completed: true,
    completedAt: '2026-01-01T00:00:00.000Z',
  },
};

/** Учётки whitelist по ролям */
const SEED_USERS: {
  email: string;
  password: string;
  name: string;
  role: UserRole;
  city?: string;
  skills?: string[];
  bio?: string;
  settings?: Prisma.InputJsonValue;
}[] = [
  { email: 'admin@volunex.local', password: 'AdminVolunex2026!', name: 'Test Admin', role: UserRole.ADMIN },
  { email: 'moderator@volunex.local', password: 'VolunexMod2026!', name: 'Test Moderator', role: UserRole.MODERATOR },
  {
    email: 'organizer@volunex.local',
    password: 'VolunexOrg2026!',
    name: 'Добрый город',
    role: UserRole.ORGANIZER,
    city: 'Москва',
    skills: ['координация', 'городские проекты', 'работа с волонтёрами'],
    bio: 'Публичный демо-профиль организации «Добрый город»: городские, экологические и образовательные инициативы.',
    settings: DEMO_ONBOARDING_SETTINGS,
  },
  {
    email: 'volunteer@volunex.local',
    password: 'VolunexVol2026!',
    name: 'Test Volunteer',
    role: UserRole.VOLUNTEER,
    city: 'Москва',
    skills: ['экология', 'логистика', 'работа с детьми'],
    bio: 'Демо-волонтёр VOLUNEX для локальной проверки.',
    settings: DEMO_ONBOARDING_SETTINGS,
  },
];

const SALT_ROUNDS = 12;
const SEED_VOL_PASSWORD = 'Seed2026Volunteer!';
const SEED_ORG_PASSWORD = 'VolunexOrg2026!';

const SEED_ORGANIZERS: {
  email: string;
  name: string;
  city: string;
  skills: string[];
  bio: string;
}[] = [
  {
    email: 'rkk.organizer@dobro.local',
    name: 'Российский Красный Крест',
    city: 'Москва',
    skills: ['здоровье', 'донорство', 'первая помощь'],
    bio: 'Демо-профиль Российского Красного Креста: донорские, медицинские и обучающие инициативы.',
  },
  {
    email: 'victory.organizer@dobro.local',
    name: 'Волонтёры Победы',
    city: 'Москва',
    skills: ['события', 'история', 'городские команды'],
    bio: 'Демо-профиль движения «Волонтёры Победы»: городские события, культура и работа с командами.',
  },
  {
    email: 'animals.organizer@dobro.local',
    name: 'Фонд помощи животным',
    city: 'Казань',
    skills: ['животные', 'приюты', 'забота'],
    bio: 'Демо-профиль фонда помощи животным: приюты, уход, выгул и адаптация питомцев.',
  },
  {
    email: 'teplo.organizer@dobro.local',
    name: 'Тепло рядом',
    city: 'Екатеринбург',
    skills: ['социальная помощь', 'пожилые', 'документы НКО'],
    bio: 'Демо-профиль городской помощи «Тепло рядом»: поддержка пожилых, семей и небольших НКО.',
  },
];

/** 21 волонтёр: целевые часы для лидерборда и demo-flow (разброс 5–120) */
const SEED_VOLUNTEERS: {
  email: string;
  name: string;
  city: string;
  skills: string[];
  targetHours: number;
}[] = [
  { email: 'vol.seed1@dobro.local', name: 'Анна Иванова', city: 'Москва', skills: ['медицина', 'педагогика', 'первая помощь'], targetHours: 120 },
  { email: 'vol.seed2@dobro.local', name: 'Дмитрий Соколов', city: 'Санкт-Петербург', skills: ['IT', 'английский язык', 'аналитика'], targetHours: 95 },
  { email: 'vol.seed3@dobro.local', name: 'Елена Морозова', city: 'Казань', skills: ['вождение', 'экология', 'организация субботников'], targetHours: 88 },
  { email: 'vol.seed4@dobro.local', name: 'Игорь Волков', city: 'Екатеринбург', skills: ['IT', 'медицина', 'документация'], targetHours: 65 },
  { email: 'vol.seed5@dobro.local', name: 'Мария Кузнецова', city: 'Новосибирск', skills: ['педагогика', 'немецкий язык', 'работа с детьми'], targetHours: 48 },
  { email: 'vol.seed6@dobro.local', name: 'Сергей Лебедев', city: 'Москва', skills: ['вождение', 'экология'], targetHours: 32 },
  { email: 'vol.seed7@dobro.local', name: 'Ольга Фёдорова', city: 'Санкт-Петербург', skills: ['медицина', 'психология'], targetHours: 28 },
  { email: 'vol.seed8@dobro.local', name: 'Павел Новиков', city: 'Казань', skills: ['IT', 'верстка', 'тестирование'], targetHours: 18 },
  { email: 'vol.seed9@dobro.local', name: 'Татьяна Романова', city: 'Екатеринбург', skills: ['педагогика', 'логопедия'], targetHours: 12 },
  { email: 'vol.seed10@dobro.local', name: 'Николай Смирнов', city: 'Новосибирск', skills: ['экология', 'фотография'], targetHours: 5 },
  { email: 'vol.seed11@dobro.local', name: 'Вера Алексеева', city: 'Москва', skills: ['пожилые', 'сопровождение', 'эмпатия'], targetHours: 42 },
  { email: 'vol.seed12@dobro.local', name: 'Руслан Ганиев', city: 'Казань', skills: ['животные', 'логистика', 'фото'], targetHours: 36 },
  { email: 'vol.seed13@dobro.local', name: 'Ксения Белова', city: 'Санкт-Петербург', skills: ['дети', 'образование', 'наставничество'], targetHours: 54 },
  { email: 'vol.seed14@dobro.local', name: 'Артём Захаров', city: 'Москва', skills: ['IT', 'документы', 'аналитика'], targetHours: 27 },
  { email: 'vol.seed15@dobro.local', name: 'Лилия Сафарова', city: 'Казань', skills: ['медицина', 'регистрация', 'первая помощь'], targetHours: 63 },
  { email: 'vol.seed16@dobro.local', name: 'Георгий Орлов', city: 'Екатеринбург', skills: ['склад', 'логистика', 'социальная помощь'], targetHours: 21 },
  { email: 'vol.seed17@dobro.local', name: 'Алина Зайцева', city: 'Новосибирск', skills: ['экология', 'природа', 'карты'], targetHours: 16 },
  { email: 'vol.seed18@dobro.local', name: 'Михаил Карпов', city: 'Москва', skills: ['спорт', 'координация', 'регистрация'], targetHours: 31 },
  { email: 'vol.seed19@dobro.local', name: 'Дарья Мельникова', city: 'Санкт-Петербург', skills: ['культура', 'архив', 'тексты'], targetHours: 24 },
  { email: 'vol.seed20@dobro.local', name: 'Степан Никитин', city: 'Москва', skills: ['наставничество', 'подростки', 'проекты'], targetHours: 19 },
  { email: 'vol.seed21@dobro.local', name: 'Юлия Осипова', city: 'Екатеринбург', skills: ['НКО', 'дизайн', 'презентации'], targetHours: 9 },
];

/** Топ-3: id бейджей из таблицы BADGES ниже */
const TOP3_BADGES: [number, string[]][] = [
  [0, ['hours_100', 'top_volunteer', 'certificate_1']],
  [1, ['hours_50', 'applications_10']],
  [2, ['hours_50', 'categories_3']],
];

const ORGANIZATIONS: { id: string; name: string; address: string; contactEmail: string; contactPhone?: string; ownerEmail: string }[] = [
  {
    id: 'seed-org-rkk',
    name: 'Российский Красный Крест',
    address: 'Москва, Никитский бульвар, 9',
    contactEmail: 'volunteer@redcross.ru',
    contactPhone: '+7 (495) 000-00-01',
    ownerEmail: 'rkk.organizer@dobro.local',
  },
  {
    id: 'seed-org-pobedy',
    name: 'Волонтёры Победы',
    address: 'Москва, Поклонная гора',
    contactEmail: 'volunteer@victorymuseum.ru',
    contactPhone: '+7 (495) 000-00-02',
    ownerEmail: 'victory.organizer@dobro.local',
  },
  {
    id: 'seed-org-dobry-gorod',
    name: 'Добрый город',
    address: 'Санкт-Петербург, Невский пр., 28',
    contactEmail: 'hello@dobrygorod.ru',
    ownerEmail: 'organizer@volunex.local',
  },
  {
    id: 'seed-org-teplo',
    name: 'Тепло рядом',
    address: 'Екатеринбург, ул. Малышева, 44',
    contactEmail: 'hello@teploryadom.ru',
    contactPhone: '+7 (343) 000-00-04',
    ownerEmail: 'teplo.organizer@dobro.local',
  },
  {
    id: 'seed-org-animals',
    name: 'Фонд помощи животным',
    address: 'Казань, ул. Баумана, 1',
    contactEmail: 'help@animals-fund.ru',
    ownerEmail: 'animals.organizer@dobro.local',
  },
];

const ORG_INDEX_MAP: Record<number, number> = {
  0: 0,
  1: 1,
  2: 2,
  3: 3,
  4: 4,
  5: 3,
  6: 2,
  7: 1,
  8: 3,
  9: 1,
};

function organizationForSeedIndex(orgIndex: number) {
  return ORGANIZATIONS[ORG_INDEX_MAP[orgIndex] ?? orgIndex] ?? ORGANIZATIONS[2];
}

type OppSeed = {
  id: string;
  title: string;
  orgIndex: number;
  location: string;
  cityIdx: number;
  date: string;
  type: OpportunityType;
  description: string;
  category: string;
  spotsTotal: number;
  spotsFilled?: number;
  tags: string[];
  isPast: boolean;
};

const CITY_COORDS: { lat: number; lng: number }[] = [
  { lat: 55.7558, lng: 37.6173 },   // Moscow
  { lat: 59.9311, lng: 30.3609 },   // Saint Petersburg
  { lat: 55.8304, lng: 49.0661 },   // Kazan
  { lat: 56.8389, lng: 60.6057 },   // Ekaterinburg
  { lat: 54.9884, lng: 82.9657 },   // Novosibirsk
];

function oppCoords(cityIdx: number, jitter: number): { geoLat: number; geoLng: number } | null {
  const base = CITY_COORDS[cityIdx];
  if (!base) return null;
  return {
    geoLat: +(base.lat + jitter * 0.012).toFixed(7),
    geoLng: +(base.lng + jitter * 0.015).toFixed(7),
  };
}

/** Core opportunities: keep IDs stable for e2e/demo flows. */
const CORE_OPPORTUNITIES: OppSeed[] = [
  // Прошлое (завершённые) — 10 шт.
  {
    id: 'seed-opp-001',
    title: 'Субботник в парке «Сокольники»',
    orgIndex: 2,
    location: 'Москва, парк Сокольники',
    cityIdx: 0,
    date: '2024-05-18',
    type: OpportunityType.Event,
    description: 'Сбор мусора, мульчирование клумб. Перчатки и инвентарь выдаём на месте.',
    category: 'ecology',
    spotsTotal: 40,
    tags: ['экология', 'парк', 'субботник'],
    isPast: true,
  },
  {
    id: 'seed-opp-002',
    title: 'Чтение с детьми в библиотеке',
    orgIndex: 2,
    location: 'Санкт-Петербург, Центральная детская библиотека',
    cityIdx: 1,
    date: '2024-07-10',
    type: OpportunityType.Event,
    description: 'Интерактивное чтение для детей 6–10 лет, 2 часа.',
    category: 'children',
    spotsTotal: 12,
    tags: ['дети', 'образование', 'литература'],
    isPast: true,
  },
  {
    id: 'seed-opp-003',
    title: 'Выгул собак в приюте',
    orgIndex: 4,
    location: 'Казань, приют «Лучик»',
    cityIdx: 2,
    date: '2024-08-24',
    type: OpportunityType.Event,
    description: 'Помощь с выгулом, кормлением, уборкой вольеров.',
    category: 'animals',
    spotsTotal: 15,
    tags: ['животные', 'приют'],
    isPast: true,
  },
  {
    id: 'seed-opp-004',
    title: 'Наблюдение за пожилыми на дому',
    orgIndex: 3,
    location: 'Екатеринбург, район Вторчермет',
    cityIdx: 3,
    date: '2024-09-15',
    type: OpportunityType.LongTerm,
    description: 'Сопровождение к врачу, покупки, разговор по телефону. График по согласованию.',
    category: 'elderly',
    spotsTotal: 8,
    tags: ['пожилые', 'на дому'],
    isPast: true,
  },
  {
    id: 'seed-opp-005',
    title: 'Донорская акция крови — волонтёры сопровождения',
    orgIndex: 0,
    location: 'Москва, НМИЦ онкологии',
    cityIdx: 0,
    date: '2024-10-05',
    type: OpportunityType.Event,
    description: 'Помощь донорам: навигация, чай, информационная поддержка.',
    category: 'health',
    spotsTotal: 25,
    tags: ['медицина', 'донорство'],
    isPast: true,
  },
  {
    id: 'seed-opp-006',
    title: 'Велопатруль безопасности',
    orgIndex: 1,
    location: 'Москва, Поклонная гора',
    cityIdx: 0,
    date: '2024-11-11',
    type: OpportunityType.Event,
    description: 'Сопровождение школьных групп, раздача памяток.',
    category: 'urban',
    spotsTotal: 20,
    tags: ['город', 'безопасность'],
    isPast: true,
  },
  {
    id: 'seed-opp-007',
    title: 'Онлайн-помощь в оформлении документов',
    orgIndex: 3,
    location: 'Удалённо',
    cityIdx: 1,
    date: '2024-12-01',
    type: OpportunityType.Remote,
    description: 'Консультации для пожилых по госуслугам, Zoom.',
    category: 'elderly',
    spotsTotal: 10,
    tags: ['удалённо', 'IT-грамотность'],
    isPast: true,
  },
  {
    id: 'seed-opp-008',
    title: 'Уборка набережной',
    orgIndex: 2,
    location: 'Новосибирск, Михайловская набережная',
    cityIdx: 4,
    date: '2025-01-25',
    type: OpportunityType.Event,
    description: 'Сбор пластика и бумаги, раздельный сбор.',
    category: 'ecology',
    spotsTotal: 35,
    tags: ['экология', 'набережная'],
    isPast: true,
  },
  {
    id: 'seed-opp-009',
    title: 'Мастер-класс для подростков «Профессии будущего»',
    orgIndex: 2,
    location: 'Казань, IT-парк',
    cityIdx: 2,
    date: '2025-02-14',
    type: OpportunityType.Event,
    description: 'Профориентация, игровые задания, 3 часа.',
    category: 'children',
    spotsTotal: 18,
    tags: ['дети', 'профориентация'],
    isPast: true,
  },
  {
    id: 'seed-opp-010',
    title: 'Раздача горячего питания нуждающимся',
    orgIndex: 3,
    location: 'Санкт-Петербург, пункт выдачи',
    cityIdx: 1,
    date: '2025-03-08',
    type: OpportunityType.Event,
    description: 'Выдача обедов, учёт получателей, помощь логистам.',
    category: 'social',
    spotsTotal: 30,
    tags: ['социальная помощь', 'еда'],
    isPast: true,
  },
  // Будущее — 10 шт.
  {
    id: 'seed-opp-011',
    title: 'Весенняя высадка деревьев',
    orgIndex: 2,
    location: 'Москва, Измайловский парк',
    cityIdx: 0,
    date: '2026-05-16',
    type: OpportunityType.Event,
    description: 'Посадка саженцев липы и клёна, инвентарь предоставляется.',
    category: 'ecology',
    spotsTotal: 50,
    tags: ['экология', 'деревья'],
    isPast: false,
  },
  {
    id: 'seed-opp-012',
    title: 'Летний лагерь для детей — вожатые',
    orgIndex: 0,
    location: 'Подмосковье, база отдыха',
    cityIdx: 0,
    date: '2026-06-01',
    type: OpportunityType.LongTerm,
    description: 'Смена 14 дней, работа с детьми 7–14 лет.',
    category: 'children',
    spotsTotal: 12,
    tags: ['дети', 'лагерь'],
    isPast: false,
  },
  {
    id: 'seed-opp-013',
    title: 'Стерилизация бездомных кошек',
    orgIndex: 4,
    location: 'Казань, ветклиника-партнёр',
    cityIdx: 2,
    date: '2026-05-20',
    type: OpportunityType.Event,
    description: 'Транспортировка животных, помощь ветеринарам.',
    category: 'animals',
    spotsTotal: 8,
    tags: ['животные', 'ветеринария'],
    isPast: false,
  },
  {
    id: 'seed-opp-014',
    title: 'Школа волонтёров Красного Креста',
    orgIndex: 0,
    location: 'Екатеринбург, учебный класс',
    cityIdx: 3,
    date: '2026-05-24',
    type: OpportunityType.Event,
    description: 'Однодневное обучение первой помощи и работе в кризисе.',
    category: 'education',
    spotsTotal: 40,
    tags: ['обучение', 'первая помощь'],
    isPast: false,
  },
  {
    id: 'seed-opp-015',
    title: 'Ночной патруль помощи бездомным',
    orgIndex: 2,
    location: 'Новосибирск, центр',
    cityIdx: 4,
    date: '2026-05-30',
    type: OpportunityType.Event,
    description: 'Раздача тёплых напитков, одеяла, навигация в кризисный центр.',
    category: 'social',
    spotsTotal: 14,
    tags: ['ночь', 'социальная помощь'],
    isPast: false,
  },
  {
    id: 'seed-opp-016',
    title: 'Редактирование сайта НКО (удалённо)',
    orgIndex: 1,
    location: 'Удалённо',
    cityIdx: 0,
    date: '2026-06-05',
    type: OpportunityType.Remote,
    description: 'Правки в CMS, 5–8 ч/нед., опыт HTML/CSS приветствуется.',
    category: 'urban',
    spotsTotal: 4,
    tags: ['IT', 'удалённо'],
    isPast: false,
  },
  {
    id: 'seed-opp-017',
    title: 'Эко-квест для школьников',
    orgIndex: 2,
    location: 'Санкт-Петербург, Елагин остров',
    cityIdx: 1,
    date: '2026-05-09',
    type: OpportunityType.Event,
    description: 'Проведение квеста про раздельный сбор и биоразнообразие.',
    category: 'ecology',
    spotsTotal: 16,
    tags: ['экология', 'дети'],
    isPast: false,
  },
  {
    id: 'seed-opp-018',
    title: 'Помощь в мобильном пункте вакцинации',
    orgIndex: 0,
    location: 'Казань, ТЦ (уточняется)',
    cityIdx: 2,
    date: '2026-06-12',
    type: OpportunityType.Event,
    description: 'Регистрация, напоминания о втором компоненте, навигация.',
    category: 'health',
    spotsTotal: 10,
    tags: ['медицина', 'вакцинация'],
    isPast: false,
  },
  {
    id: 'seed-opp-019',
    title: 'Долгосрочное наставничество молодёжи',
    orgIndex: 2,
    location: 'Екатеринбург, молодёжный центр',
    cityIdx: 3,
    date: '2026-06-15',
    type: OpportunityType.LongTerm,
    description: 'Встречи 2 раза в месяц, помощь с учёбой и проектами.',
    category: 'children',
    spotsTotal: 6,
    tags: ['наставничество', 'молодёжь'],
    isPast: false,
  },
  {
    id: 'seed-opp-020',
    title: 'Установка урн для раздельного сбора',
    orgIndex: 2,
    location: 'Москва, районы (уточняется)',
    cityIdx: 0,
    date: '2026-07-01',
    type: OpportunityType.Event,
    description: 'Монтаж и маркировка контейнеров, инструктаж жителей.',
    category: 'urban',
    spotsTotal: 22,
    tags: ['экология', 'город'],
    isPast: false,
  },
];

/** Additional demo opportunities: realistic coverage without inflating the dataset. */
const ENRICHED_OPPORTUNITIES: OppSeed[] = [
  {
    id: 'seed-opp-021',
    title: 'Навигация для пациентов в детской больнице',
    orgIndex: 0,
    location: 'Москва, Морозовская детская больница',
    cityIdx: 0,
    date: '2026-05-18',
    type: OpportunityType.Event,
    description: 'Волонтёры встречают семьи у входа, помогают найти кабинет и объясняют маршрут по корпусам. Перед сменой проходит короткий инструктаж по этике общения с пациентами и правилам больницы.',
    category: 'health',
    spotsTotal: 18,
    spotsFilled: 12,
    tags: ['здоровье', 'больница', 'пациенты', 'дети', 'навигация'],
    isPast: false,
  },
  {
    id: 'seed-opp-022',
    title: 'День донора в университетском кампусе',
    orgIndex: 0,
    location: 'Санкт-Петербург, кампус Политеха',
    cityIdx: 1,
    date: '2026-05-21',
    type: OpportunityType.Event,
    description: 'Нужны помощники для регистрации доноров, сопровождения до зоны отдыха и выдачи памяток. Подойдёт тем, кто спокойно общается с людьми и умеет держать очередь без суеты.',
    category: 'health',
    spotsTotal: 24,
    spotsFilled: 19,
    tags: ['донорство', 'кровь', 'медицина', 'здоровье', 'студенты'],
    isPast: false,
  },
  {
    id: 'seed-opp-023',
    title: 'IT-аудит сайта небольшого благотворительного фонда',
    orgIndex: 8,
    location: 'Удалённо',
    cityIdx: 0,
    date: '2026-05-25',
    type: OpportunityType.Remote,
    description: 'Фонду нужен понятный список проблем на сайте: формы, мобильная версия, скорость загрузки и доступность. Итог — короткий документ с приоритетами, который команда сможет отдать разработчику.',
    category: 'it',
    spotsTotal: 5,
    spotsFilled: 2,
    tags: ['IT', 'НКО', 'сайт', 'аудит', 'удалённо'],
    isPast: false,
  },
  {
    id: 'seed-opp-024',
    title: 'Дизайн шаблонов для отчётов НКО',
    orgIndex: 8,
    location: 'Удалённо',
    cityIdx: 0,
    date: '2026-06-02',
    type: OpportunityType.Remote,
    description: 'Нужно собрать аккуратные шаблоны презентации и годового отчёта для небольшой НКО. Подойдут навыки Figma, PowerPoint или Google Slides, а также внимание к структуре данных.',
    category: 'it',
    spotsTotal: 4,
    spotsFilled: 1,
    tags: ['IT', 'дизайн', 'НКО', 'документы', 'удалённо'],
    isPast: false,
  },
  {
    id: 'seed-opp-025',
    title: 'Онлайн-наставник по математике для подростков',
    orgIndex: 6,
    location: 'Удалённо',
    cityIdx: 4,
    date: '2026-06-07',
    type: OpportunityType.LongTerm,
    description: 'Подросткам из небольших городов нужны регулярные занятия по базовой математике и подготовке к экзаменам. Формат — один созвон в неделю и короткое домашнее задание.',
    category: 'mentorship',
    spotsTotal: 10,
    spotsFilled: 6,
    tags: ['наставничество', 'подростки', 'образование', 'математика', 'удалённо'],
    isPast: false,
  },
  {
    id: 'seed-opp-026',
    title: 'Карьерные встречи для школьников',
    orgIndex: 6,
    location: 'Новосибирск, лицей №130',
    cityIdx: 4,
    date: '2026-06-10',
    type: OpportunityType.Event,
    description: 'Школьники 8–10 классов знакомятся с разными профессиями через короткие встречи с волонтёрами. Нужны модераторы групп, фотограф и помощники на регистрации.',
    category: 'education',
    spotsTotal: 16,
    spotsFilled: 9,
    tags: ['дети', 'школьники', 'подростки', 'профориентация', 'образование'],
    isPast: false,
  },
  {
    id: 'seed-opp-027',
    title: 'Кружок чтения для детей в семейном центре',
    orgIndex: 2,
    location: 'Москва, семейный центр на Преображенке',
    cityIdx: 0,
    date: '2026-06-14',
    type: OpportunityType.LongTerm,
    description: 'Раз в неделю волонтёры читают с детьми, обсуждают книги и помогают им сделать небольшие творческие задания. Организаторы дают подборку литературы и сценарий занятия.',
    category: 'children',
    spotsTotal: 8,
    spotsFilled: 5,
    tags: ['дети', 'чтение', 'образование', 'семейный центр'],
    isPast: false,
  },
  {
    id: 'seed-opp-028',
    title: 'Сопровождение пожилых на приём к врачу',
    orgIndex: 5,
    location: 'Екатеринбург, район Уралмаш',
    cityIdx: 3,
    date: '2026-06-16',
    type: OpportunityType.LongTerm,
    description: 'Подопечным центра нужна помощь с дорогой до поликлиники, записью на стойке и обратным маршрутом домой. Координатор заранее связывает волонтёра с человеком и передаёт маршрут.',
    category: 'elderly',
    spotsTotal: 14,
    spotsFilled: 8,
    tags: ['пожилые', 'старшие', 'сопровождение', 'врач', 'помощь дома'],
    isPast: false,
  },
  {
    id: 'seed-opp-029',
    title: 'Телефонные звонки одиноким пожилым людям',
    orgIndex: 5,
    location: 'Удалённо',
    cityIdx: 3,
    date: '2026-06-18',
    type: OpportunityType.Remote,
    description: 'Волонтёры звонят подопечным по согласованному списку, узнают о самочувствии и передают координатору важные сигналы. Нужны спокойствие, эмпатия и готовность соблюдать конфиденциальность.',
    category: 'elderly',
    spotsTotal: 20,
    spotsFilled: 11,
    tags: ['пожилые', 'старшие', 'звонки', 'удалённо', 'поддержка'],
    isPast: false,
  },
  {
    id: 'seed-opp-030',
    title: 'Котокафе приюта: день адаптации животных',
    orgIndex: 4,
    location: 'Казань, приют «Лучик»',
    cityIdx: 2,
    date: '2026-06-20',
    type: OpportunityType.Event,
    description: 'Нужно помочь сотрудникам приюта подготовить кошек к знакомству с будущими хозяевами: уборка, игры, фото и спокойное сопровождение гостей. Места почти разобраны, часть заявок уйдёт в лист ожидания.',
    category: 'animals',
    spotsTotal: 6,
    spotsFilled: 6,
    tags: ['животные', 'приют', 'кошки', 'уход', 'корм'],
    isPast: false,
  },
  {
    id: 'seed-opp-031',
    title: 'Выгул собак перед выставкой пристройства',
    orgIndex: 4,
    location: 'Казань, парк Горького',
    cityIdx: 2,
    date: '2026-06-22',
    type: OpportunityType.Event,
    description: 'Команде приюта нужны волонтёры, чтобы выгулять собак, помочь с водой и поддержать порядок на площадке. Перед началом будет инструктаж по безопасному общению с животными.',
    category: 'animals',
    spotsTotal: 18,
    spotsFilled: 10,
    tags: ['животные', 'собаки', 'выгул', 'приют'],
    isPast: false,
  },
  {
    id: 'seed-opp-032',
    title: 'Очистка берега реки от пластика',
    orgIndex: 2,
    location: 'Новосибирск, берег Оби',
    cityIdx: 4,
    date: '2026-06-27',
    type: OpportunityType.Event,
    description: 'Команды собирают пластик и стекло на популярных местах отдыха, сортируют отходы и отмечают проблемные точки на карте. Перчатки, мешки и питьевая вода будут на месте.',
    category: 'ecology',
    spotsTotal: 45,
    spotsFilled: 31,
    tags: ['экология', 'природа', 'река', 'пластик', 'раздельный сбор'],
    isPast: false,
  },
  {
    id: 'seed-opp-033',
    title: 'Учёт деревьев в городском парке',
    orgIndex: 2,
    location: 'Москва, парк «Фили»',
    cityIdx: 0,
    date: '2026-07-04',
    type: OpportunityType.Event,
    description: 'Волонтёры вместе с экологом отмечают состояние деревьев, фотографируют сухостой и помогают собрать карту для районной инициативы. Подойдёт тем, кто любит спокойную работу на природе.',
    category: 'ecology',
    spotsTotal: 20,
    spotsFilled: 7,
    tags: ['экология', 'природа', 'деревья', 'карта', 'парк'],
    isPast: false,
  },
  {
    id: 'seed-opp-034',
    title: 'Медиа-волонтёры для фестиваля дворового спорта',
    orgIndex: 9,
    location: 'Казань, Кремлёвская набережная',
    cityIdx: 2,
    date: '2026-07-06',
    type: OpportunityType.Event,
    description: 'Нужны фотографы, помощники судей и координаторы детских команд на городском спортивном фестивале. Организаторы заранее распределят роли и выдадут тайминг площадок.',
    category: 'sport',
    spotsTotal: 28,
    spotsFilled: 21,
    tags: ['спорт', 'городское событие', 'дети', 'фестиваль', 'медиа'],
    isPast: false,
  },
  {
    id: 'seed-opp-035',
    title: 'Волонтёры на инклюзивный забег',
    orgIndex: 9,
    location: 'Москва, ВДНХ',
    cityIdx: 0,
    date: '2026-07-11',
    type: OpportunityType.Event,
    description: 'Команде забега нужны люди на регистрации, пунктах воды и навигации участников. Часть ролей подходит новичкам, часть — тем, кто уже работал на массовых событиях.',
    category: 'sport',
    spotsTotal: 35,
    spotsFilled: 28,
    tags: ['спорт', 'инклюзия', 'городское событие', 'регистрация'],
    isPast: false,
  },
  {
    id: 'seed-opp-036',
    title: 'Экскурсионные помощники в музее для детей',
    orgIndex: 7,
    location: 'Санкт-Петербург, музей истории города',
    cityIdx: 1,
    date: '2026-07-14',
    type: OpportunityType.Event,
    description: 'В музее проходит день семейных экскурсий: нужно встречать группы, помогать детям с заданиями и направлять посетителей между залами. Перед событием будет вводная встреча с куратором.',
    category: 'culture',
    spotsTotal: 14,
    spotsFilled: 6,
    tags: ['культура', 'музей', 'дети', 'экскурсия', 'городское событие'],
    isPast: false,
  },
  {
    id: 'seed-opp-037',
    title: 'Оцифровка архива устных историй',
    orgIndex: 7,
    location: 'Удалённо',
    cityIdx: 1,
    date: '2026-07-18',
    type: OpportunityType.Remote,
    description: 'Нужно расшифровать короткие аудиоинтервью старших жителей района и оформить их в общий архив. Подойдёт тем, кто внимателен к тексту и умеет бережно работать с личными историями.',
    category: 'culture',
    spotsTotal: 12,
    spotsFilled: 4,
    tags: ['культура', 'архив', 'удалённо', 'истории', 'пожилые'],
    isPast: false,
  },
  {
    id: 'seed-opp-038',
    title: 'Срочный сбор наборов для семей после пожара',
    orgIndex: 3,
    location: 'Екатеринбург, гуманитарный склад',
    cityIdx: 3,
    date: '2026-05-11',
    type: OpportunityType.Event,
    description: 'Нужно быстро собрать продуктовые и гигиенические наборы, промаркировать коробки и помочь с погрузкой. Смена короткая, но важна точность и готовность работать в темпе.',
    category: 'social',
    spotsTotal: 26,
    spotsFilled: 18,
    tags: ['срочно', 'разовая помощь', 'семьи', 'склад', 'логистика'],
    isPast: false,
  },
  {
    id: 'seed-opp-039',
    title: 'Перевод инструкций для благотворительной горячей линии',
    orgIndex: 8,
    location: 'Удалённо',
    cityIdx: 0,
    date: '2026-07-22',
    type: OpportunityType.Remote,
    description: 'Горячей линии нужны понятные инструкции на русском и английском для операторов и волонтёров. Можно помогать удалённо, задачи разбиты на небольшие документы.',
    category: 'it',
    spotsTotal: 8,
    spotsFilled: 3,
    tags: ['удалённо', 'документы', 'НКО', 'перевод', 'горячая линия'],
    isPast: false,
  },
  {
    id: 'seed-opp-040',
    title: 'Наставничество подростков в проектной школе',
    orgIndex: 6,
    location: 'Москва, центр «Старт»',
    cityIdx: 0,
    date: '2026-08-01',
    type: OpportunityType.LongTerm,
    description: 'Подростки готовят социальные проекты, а волонтёры помогают им сформулировать идею, распределить роли и подготовить презентацию. Формат гибридный: очная встреча раз в месяц и онлайн-поддержка между ними.',
    category: 'mentorship',
    spotsTotal: 9,
    spotsFilled: 5,
    tags: ['наставничество', 'подростки', 'проекты', 'образование', 'гибрид'],
    isPast: false,
  },
];

const OPPORTUNITIES: OppSeed[] = [...CORE_OPPORTUNITIES, ...ENRICHED_OPPORTUNITIES];

async function cleanupPreviousSeedDemo(): Promise<void> {
  const opps = await prisma.opportunity.findMany({
    where: { OR: [{ id: { startsWith: 'seed-opp' } }, { organizationId: { startsWith: 'seed-org' } }] },
    select: { id: true },
  });
  const oppIds = opps.map((o) => o.id);
  if (oppIds.length === 0) return;

  await prisma.review.deleteMany({ where: { opportunityId: { in: oppIds } } });
  await prisma.hourEntry.deleteMany({ where: { opportunityId: { in: oppIds } } });

  const applications = await prisma.application.findMany({
    where: { opportunityId: { in: oppIds } },
    select: { id: true },
  });
  const appIds = applications.map((a) => a.id);
  if (appIds.length > 0) {
    await prisma.conversation.deleteMany({ where: { applicationId: { in: appIds } } });
  }
  await prisma.application.deleteMany({ where: { opportunityId: { in: oppIds } } });
  await prisma.opportunity.deleteMany({ where: { id: { in: oppIds } } });

  await prisma.orgMember.deleteMany({ where: { organizationId: { startsWith: 'seed-org' } } });
  await prisma.organization.deleteMany({ where: { id: { startsWith: 'seed-org' } } });

  const seedEmails = SEED_VOLUNTEERS.map((v) => v.email);
  await prisma.userBadge.deleteMany({
    where: { user: { email: { in: seedEmails } } },
  });
}

const BADGES: { id: string; name: string; description: string; emoji: string; color: string; category: string }[] = [
  { id: 'first_application', name: 'Первый шаг', description: 'Подал первую заявку', emoji: '🌱', color: 'green', category: 'first_steps' },
  { id: 'first_approved', name: 'Добро пожаловать', description: 'Первая заявка одобрена', emoji: '✅', color: 'emerald', category: 'first_steps' },
  { id: 'profile_complete', name: 'Готов к делу', description: 'Заполнены город, био и навыки', emoji: '⚡', color: 'yellow', category: 'first_steps' },
  { id: 'first_hour', name: 'Первый час', description: 'Записан первый волонтёрский час', emoji: '⏱️', color: 'blue', category: 'first_steps' },
  { id: 'applications_5', name: 'Активный волонтёр', description: 'Подано 5 заявок', emoji: '🔥', color: 'orange', category: 'activity' },
  { id: 'applications_10', name: 'Опытный волонтёр', description: 'Подано 10 заявок', emoji: '💪', color: 'red', category: 'activity' },
  { id: 'applications_25', name: 'Ветеран', description: 'Подано 25 заявок', emoji: '🏅', color: 'gold', category: 'activity' },
  { id: 'hours_10', name: '10 часов', description: '10 волонтёрских часов', emoji: '⏰', color: 'blue', category: 'activity' },
  { id: 'hours_50', name: '50 часов', description: '50 волонтёрских часов', emoji: '🕐', color: 'indigo', category: 'activity' },
  { id: 'hours_100', name: '100 часов', description: '100 волонтёрских часов', emoji: '💯', color: 'violet', category: 'activity' },
  { id: 'categories_3', name: 'Разносторонний', description: 'Заявки в 3+ разных категориях', emoji: '🌈', color: 'pink', category: 'diversity' },
  { id: 'categories_5', name: 'Универсальный', description: 'Заявки в 5+ разных категориях', emoji: '🦋', color: 'purple', category: 'diversity' },
  { id: 'cities_2', name: 'Путешественник', description: 'Заявки в 2+ разных городах', emoji: '🗺️', color: 'teal', category: 'diversity' },
  { id: 'certificate_1', name: 'Сертифицированный', description: 'Получен первый сертификат', emoji: '🎓', color: 'blue', category: 'excellence' },
  { id: 'certificate_5', name: 'Профессионал', description: 'Получено 5 сертификатов', emoji: '🏆', color: 'gold', category: 'excellence' },
  { id: 'approved_rate_80', name: 'Надёжный', description: '80%+ одобренных заявок (мин. 5)', emoji: '🎯', color: 'green', category: 'excellence' },
  { id: 'streak_3', name: 'Постоянство', description: 'Заявки в 3 месяца подряд', emoji: '📅', color: 'orange', category: 'excellence' },
  { id: 'early_adopter', name: 'Первопроходец', description: 'В числе первых 100 пользователей', emoji: '🚀', color: 'violet', category: 'special' },
  { id: 'top_volunteer', name: 'Топ волонтёр', description: 'Топ-10% по часам за месяц', emoji: '⭐', color: 'yellow', category: 'special' },
  { id: 'recommendation_used', name: 'По рекомендации', description: 'Подал заявку по ML-рекомендации', emoji: '🤖', color: 'indigo', category: 'special' },
];

/** Распределение завершённых заявок: для каждого волонтёра индексы возможностей 0–9 (прошлые) */
const COMPLETED_OPP_INDICES_BY_VOL: number[][] = [
  [0, 1, 2, 3, 4],
  [0, 5, 6, 7, 8],
  [1, 2, 4, 9, 7],
  [3, 4, 5, 6, 8],
  [0, 2, 5, 9, 7],
  [1, 3, 8, 9],
  [4, 6, 7, 9],
  [5, 6, 8],
  [2, 3, 9],
  [0, 8],
  [3, 6, 9],
  [2, 5, 7],
  [1, 8, 9],
  [0, 6],
  [4, 5],
  [3, 9],
  [0, 7],
  [5, 8],
  [1, 6],
  [8, 9],
  [6, 7],
];

/** Отзывы: для возможности pastOppIndex — тексты и sentiment (3 волонтёра-автора по индексам) */
const REVIEW_PLANS: {
  oppIndex: number;
  authors: [number, number, number];
  items: { sentiment: 'positive' | 'neutral' | 'negative'; score: number; rating: number; text: string }[];
}[] = [
  {
    oppIndex: 0,
    authors: [0, 1, 2],
    items: [
      { sentiment: 'positive', score: 0.92, rating: 5, text: 'Отлично организовано, всё чётко по времени. После субботника парк стал заметно чище — приятно участвовать!' },
      { sentiment: 'neutral', score: 0.52, rating: 4, text: 'Нормально, но не хватило мусорных пакетов в начале. В целом впечатление хорошее.' },
      { sentiment: 'negative', score: 0.22, rating: 2, text: 'Организация на месте запутанная, долго ждали координатора. Надеюсь, в следующий раз будет лучше.' },
    ],
  },
  {
    oppIndex: 1,
    authors: [0, 2, 5],
    items: [
      { sentiment: 'positive', score: 0.88, rating: 5, text: 'Дети были в восторге, материалы интересные. Обязательно приду ещё раз.' },
      { sentiment: 'positive', score: 0.85, rating: 5, text: 'Тёплая атмосфера, библиотекари благодарны. Очень душевный проект.' },
      { sentiment: 'neutral', score: 0.48, rating: 3, text: 'Всё ок, но хотелось бы больше времени на обсуждение книг.' },
    ],
  },
  {
    oppIndex: 2,
    authors: [0, 4, 8],
    items: [
      { sentiment: 'positive', score: 0.91, rating: 5, text: 'Собаки милые, персонал приюта отзывчивый. Помогла с кормлением — классный опыт.' },
      { sentiment: 'positive', score: 0.87, rating: 5, text: 'Долго хотела попробовать — не пожалела. Инструктаж понятный.' },
      { sentiment: 'neutral', score: 0.55, rating: 4, text: 'Хорошо, но вольеры узковаты, немного душно.' },
    ],
  },
  {
    oppIndex: 3,
    authors: [0, 3, 5],
    items: [
      { sentiment: 'positive', score: 0.9, rating: 5, text: 'Бабушка очень благодарила за помощь с продуктами. Чувствую реальную пользу.' },
      { sentiment: 'neutral', score: 0.45, rating: 4, text: 'В целом полезно, иногда сложно согласовать время визитов.' },
      { sentiment: 'negative', score: 0.18, rating: 2, text: 'Координатор долго не отвечал на сообщения, пришлось переносить визит.' },
    ],
  },
  {
    oppIndex: 4,
    authors: [0, 2, 3],
    items: [
      { sentiment: 'positive', score: 0.94, rating: 5, text: 'Профессиональная организация, чёткие инструкции. Горжусь участием в такой акции.' },
      { sentiment: 'positive', score: 0.89, rating: 5, text: 'Всё безопасно, медперсонал внимательный.' },
      { sentiment: 'neutral', score: 0.5, rating: 4, text: 'Очередь доноров большая, пришлось немного подождать.' },
    ],
  },
  {
    oppIndex: 5,
    authors: [1, 3, 4],
    items: [
      { sentiment: 'positive', score: 0.86, rating: 5, text: 'Интересный формат, дети внимательные. Погода выдалась отличная.' },
      { sentiment: 'neutral', score: 0.42, rating: 4, text: 'Нормально, но не хватило воды на точках.' },
      { sentiment: 'positive', score: 0.81, rating: 5, text: 'Спасибо организаторам за безопасность и ясные маршруты.' },
    ],
  },
  {
    oppIndex: 6,
    authors: [1, 3, 7],
    items: [
      { sentiment: 'positive', score: 0.9, rating: 5, text: 'Помогла бабушке подключить госуслуги — она наконец записалась к врачу. Бесценно!' },
      { sentiment: 'neutral', score: 0.58, rating: 4, text: 'Удобно онлайн, но связь иногда пропадала.' },
      { sentiment: 'positive', score: 0.83, rating: 5, text: 'Спокойные консультанты, терпеливо объясняли даже базовые вещи.' },
    ],
  },
  {
    oppIndex: 7,
    authors: [1, 2, 4],
    items: [
      { sentiment: 'positive', score: 0.88, rating: 5, text: 'Набережная стала чище, собрали много пластика. Команда дружная!' },
      { sentiment: 'positive', score: 0.84, rating: 5, text: 'Классный день, познакомился с единомышленниками.' },
      { sentiment: 'neutral', score: 0.47, rating: 3, text: 'Холодно было, но организация на уровне.' },
    ],
  },
  {
    oppIndex: 8,
    authors: [1, 3, 7],
    items: [
      { sentiment: 'positive', score: 0.91, rating: 5, text: 'Подростки активно участвовали, много вопросов про IT-сферу — было полезно и мне самой.' },
      { sentiment: 'neutral', score: 0.44, rating: 4, text: 'Хорошо, но не хватило времени на индивидуальные беседы.' },
      { sentiment: 'positive', score: 0.8, rating: 5, text: 'Отличная площадка и организаторы из Казани — молодцы!' },
    ],
  },
  {
    oppIndex: 9,
    authors: [2, 3, 4],
    items: [
      { sentiment: 'positive', score: 0.93, rating: 5, text: 'Очередь шла быстро, люди благодарные. Горжусь, что был в команде.' },
      { sentiment: 'neutral', score: 0.51, rating: 4, text: 'Устал физически, но атмосфера тёплая.' },
      { sentiment: 'negative', score: 0.25, rating: 3, text: 'Немного хаоса с очередью в пик часа, не хватило координаторов.' },
    ],
  },
];

function splitHours(total: number, parts: number): number[] {
  if (parts <= 0) return [];
  const base = Math.floor((total * 100) / parts) / 100;
  const arr = Array(parts).fill(base);
  let sum = arr.reduce((a, b) => a + b, 0);
  let i = 0;
  while (sum < total && i < parts * 10) {
    arr[i % parts] = Math.round((arr[i % parts] + 0.01) * 100) / 100;
    sum = arr.reduce((a, b) => a + b, 0);
    i++;
  }
  const diff = Math.round((total - sum) * 100) / 100;
  if (diff !== 0) arr[0] = Math.round((arr[0] + diff) * 100) / 100;
  return arr;
}

async function main(): Promise<void> {
  const count = await prisma.platformSettings.count();
  if (count === 0) {
    await prisma.platformSettings.create({
      data: {
        categories: DEFAULT_CATEGORIES,
        maxFilesPerUpload: 5,
        maxUploadSizeBytes: 10 * 1024 * 1024,
        allowedMimeTypes: ['image/*', 'application/pdf'],
        moderationSettings: DEFAULT_MODERATION_SETTINGS as object,
      },
    });
    console.log('Created default PlatformSettings');
  } else {
    await prisma.platformSettings.updateMany({
      data: { categories: DEFAULT_CATEGORIES },
    });
    console.log('Updated PlatformSettings.categories');
  }

  for (const { email, password, name, role, city, skills, bio, settings } of SEED_USERS) {
    const existing = await prisma.user.findUnique({ where: { email } });
    const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(name.replace(/\s+/, '+'))}&background=random&size=128`;
    if (!existing) {
      const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
      await prisma.user.create({
        data: {
          email,
          passwordHash,
          name,
          role,
          status: UserStatus.ACTIVE,
          avatar: avatarUrl,
          city,
          skills: skills ?? [],
          bio,
          settings,
        },
      });
      console.log(`Created ${role}: ${email}`);
    } else {
      await prisma.user.update({
        where: { email },
        data: {
          role,
          status: UserStatus.ACTIVE,
          name,
          avatar: avatarUrl,
          city,
          skills: skills ?? [],
          bio,
          settings,
        },
      });
      console.log(`Updated existing ${email} to role ${role}`);
    }
  }

  for (const badge of BADGES) {
    await prisma.badge.upsert({
      where: { id: badge.id },
      create: badge,
      update: { name: badge.name, description: badge.description, emoji: badge.emoji, color: badge.color, category: badge.category },
    });
  }
  console.log(`Seeded ${BADGES.length} badges`);

  const COMPANIES = [
    { name: 'Company A', slug: 'company-a' },
    { name: 'Company B', slug: 'company-b' },
  ];
  for (const c of COMPANIES) {
    await prisma.company.upsert({
      where: { slug: c.slug },
      create: c,
      update: { name: c.name },
    });
  }
  const companyA = await prisma.company.findUnique({ where: { slug: 'company-a' } });
  if (companyA) {
    await prisma.user.updateMany({
      where: { email: { in: ['volunteer@volunex.local', 'admin@volunex.local'] } },
      data: { companyId: companyA.id },
    });
    console.log('Assigned volunteer and admin to Company A');
  }

  await cleanupPreviousSeedDemo();

  const organizer = await prisma.user.findUnique({ where: { email: 'organizer@volunex.local' } });
  if (!organizer) {
    console.log('organizer@volunex.local not found — skip demo data');
    return;
  }

  const organizerUsersByEmail = new Map<string, NonNullable<typeof organizer>>();
  organizerUsersByEmail.set(organizer.email, organizer);
  for (const seedOrganizer of SEED_ORGANIZERS) {
    const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(seedOrganizer.name.replace(/\s+/, '+'))}&background=0f766e&color=ffffff&size=128`;
    const passwordHash = await bcrypt.hash(SEED_ORG_PASSWORD, SALT_ROUNDS);
    const user = await prisma.user.upsert({
      where: { email: seedOrganizer.email },
      create: {
        email: seedOrganizer.email,
        passwordHash,
        name: seedOrganizer.name,
        role: UserRole.ORGANIZER,
        status: UserStatus.ACTIVE,
        avatar: avatarUrl,
        city: seedOrganizer.city,
        skills: seedOrganizer.skills,
        bio: seedOrganizer.bio,
        settings: DEMO_ONBOARDING_SETTINGS,
      },
      update: {
        name: seedOrganizer.name,
        role: UserRole.ORGANIZER,
        status: UserStatus.ACTIVE,
        avatar: avatarUrl,
        city: seedOrganizer.city,
        skills: seedOrganizer.skills,
        bio: seedOrganizer.bio,
        settings: DEMO_ONBOARDING_SETTINGS,
      },
    });
    organizerUsersByEmail.set(user.email, user);
  }
  console.log(`Upserted ${organizerUsersByEmail.size} demo organizer profiles`);

  const imageUrls = Array.from({ length: OPPORTUNITIES.length }, (_, i) => `https://picsum.photos/seed/dobro${i}/800/500`);

  for (const org of ORGANIZATIONS) {
    const owner = organizerUsersByEmail.get(org.ownerEmail) ?? organizer;
    await prisma.organization.upsert({
      where: { id: org.id },
      create: {
        id: org.id,
        name: org.name,
        type: 'НКО',
        address: org.address,
        contactEmail: org.contactEmail,
        contactPhone: org.contactPhone ?? null,
      },
      update: {
        name: org.name,
        address: org.address,
        contactEmail: org.contactEmail,
        contactPhone: org.contactPhone ?? null,
      },
    });
    await prisma.orgMember.upsert({
      where: { organizationId_userId: { organizationId: org.id, userId: owner.id } },
      create: {
        organizationId: org.id,
        userId: owner.id,
        role: OrgMemberRole.OWNER,
        addedAt: new Date(),
      },
      update: {},
    });
  }
  console.log(`Upserted ${ORGANIZATIONS.length} organizations`);

  const volunteerUsers: { id: string; email: string }[] = [];
  for (const v of SEED_VOLUNTEERS) {
    const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(v.name.replace(/\s+/, '+'))}&background=EBE4D7&color=44403C&size=128`;
    const passwordHash = await bcrypt.hash(SEED_VOL_PASSWORD, SALT_ROUNDS);
    const user = await prisma.user.upsert({
      where: { email: v.email },
      create: {
        email: v.email,
        passwordHash,
        name: v.name,
        role: UserRole.VOLUNTEER,
        status: UserStatus.ACTIVE,
        city: v.city,
        skills: v.skills,
        bio: `Волонтёр платформы «Добро». Интересы: ${v.skills.slice(0, 2).join(', ')}.`,
        avatar: avatarUrl,
        impactHours: 0,
      },
      update: {
        name: v.name,
        city: v.city,
        skills: v.skills,
        bio: `Волонтёр платформы «Добро». Интересы: ${v.skills.slice(0, 2).join(', ')}.`,
        avatar: avatarUrl,
        status: UserStatus.ACTIVE,
      },
    });
    volunteerUsers.push({ id: user.id, email: user.email });
  }
  console.log(`Upserted ${volunteerUsers.length} seed volunteers`);

  for (let i = 0; i < OPPORTUNITIES.length; i++) {
    const o = OPPORTUNITIES[i];
    const org = organizationForSeedIndex(o.orgIndex);
    const owner = organizerUsersByEmail.get(org.ownerEmail) ?? organizer;
    const filled = o.spotsFilled ?? (o.isPast ? Math.min(o.spotsTotal, 12 + (i % 5) * 2) : Math.min(o.spotsTotal, 3 + (i % 4)));
    const isRemote = o.type === OpportunityType.Remote && o.location === 'Удалённо';
    const coords = isRemote ? null : oppCoords(o.cityIdx, i - 10);
    await prisma.opportunity.upsert({
      where: { id: o.id },
      create: {
        id: o.id,
        title: o.title,
        organizerId: owner.id,
        organizationId: org.id,
        organizationName: org.name,
        location: o.location,
        geoLat: coords?.geoLat,
        geoLng: coords?.geoLng,
        date: o.date,
        type: o.type,
        description: o.description,
        imageUrl: imageUrls[i],
        category: o.category,
        spotsTotal: o.spotsTotal,
        spotsFilled: filled,
        tags: o.tags,
        isDraft: false,
        isClosed: o.isPast,
        closedAt: o.isPast ? new Date(`${o.date}T12:00:00Z`) : null,
        isArchived: o.isPast,
        archivedAt: o.isPast ? new Date(`${o.date}T12:00:00Z`) : null,
      },
      update: {
        title: o.title,
        organizerId: owner.id,
        organizationId: org.id,
        organizationName: org.name,
        location: o.location,
        geoLat: coords?.geoLat,
        geoLng: coords?.geoLng,
        date: o.date,
        type: o.type,
        description: o.description,
        imageUrl: imageUrls[i],
        category: o.category,
        spotsTotal: o.spotsTotal,
        spotsFilled: filled,
        tags: o.tags,
        isClosed: o.isPast,
        closedAt: o.isPast ? new Date(`${o.date}T12:00:00Z`) : null,
        isArchived: o.isPast,
        archivedAt: o.isPast ? new Date(`${o.date}T12:00:00Z`) : null,
      },
    });
  }
  console.log(`Upserted ${OPPORTUNITIES.length} opportunities`);

  const pastOppIds = OPPORTUNITIES.filter((_, idx) => idx < 10).map((o) => o.id);

  for (let vi = 0; vi < SEED_VOLUNTEERS.length; vi++) {
    const vol = volunteerUsers[vi];
    const oppIndices = COMPLETED_OPP_INDICES_BY_VOL[vi];
    const targetH = SEED_VOLUNTEERS[vi].targetHours;
    const hoursParts = splitHours(targetH, oppIndices.length);

    for (let j = 0; j < oppIndices.length; j++) {
      const oppIdx = oppIndices[j];
      const completedOpportunity = OPPORTUNITIES[oppIdx];
      const oppId = completedOpportunity.id;
      const completedOrg = organizationForSeedIndex(completedOpportunity.orgIndex);
      const completedOwner = organizerUsersByEmail.get(completedOrg.ownerEmail) ?? organizer;
      const hrs = hoursParts[j] ?? targetH / oppIndices.length;

      await prisma.application.upsert({
        where: { opportunityId_volunteerId: { opportunityId: oppId, volunteerId: vol.id } },
        create: {
          opportunityId: oppId,
          volunteerId: vol.id,
          status: ApplicationStatus.COMPLETED,
          appliedDate: new Date(`2024-01-${10 + vi}T10:00:00Z`),
          method: 'FORM',
        },
        update: { status: ApplicationStatus.COMPLETED },
      });

      const heId = `seed-he-${vi}-${oppIdx}`;
      await prisma.hourEntry.upsert({
        where: { id: heId },
        create: {
          id: heId,
          volunteerId: vol.id,
          opportunityId: oppId,
          opportunityTitle: completedOpportunity.title,
          organizerId: completedOwner.id,
          date: new Date(completedOpportunity.date),
          hours: new Prisma.Decimal(hrs.toFixed(2)),
          note: 'Подтверждено организатором (seed).',
          status: HourEntryStatus.VERIFIED,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        update: {
          organizerId: completedOwner.id,
          hours: new Prisma.Decimal(hrs.toFixed(2)),
          status: HourEntryStatus.VERIFIED,
        },
      });
    }
  }

  for (const plan of REVIEW_PLANS) {
    const oppId = OPPORTUNITIES[plan.oppIndex].id;
    for (let k = 0; k < 3; k++) {
      const authorId = volunteerUsers[plan.authors[k]].id;
      const item = plan.items[k];
      await prisma.review.upsert({
        where: { authorId_opportunityId: { authorId, opportunityId: oppId } },
        create: {
          authorId,
          targetId: oppId,
          targetType: ReviewTargetType.OPPORTUNITY,
          opportunityId: oppId,
          rating: item.rating,
          text: item.text,
          sentimentLabel: item.sentiment,
          sentimentScore: item.score,
          emotions: item.sentiment === 'positive' ? ['радость', 'благодарность'] : item.sentiment === 'negative' ? ['разочарование'] : ['спокойствие'],
          aspects: { organization: item.sentiment, communication: 'neutral' },
          analyzedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        update: {
          text: item.text,
          rating: item.rating,
          sentimentLabel: item.sentiment,
          sentimentScore: item.score,
        },
      });
    }
  }
  console.log('Created applications, hour entries, reviews for past opportunities');

  for (const org of ORGANIZATIONS) {
    const rows = await prisma.review.findMany({
      where: {
        targetType: ReviewTargetType.OPPORTUNITY,
        opportunity: { organizationId: org.id },
      },
      select: { rating: true },
    });
    const count = rows.length;
    const avg = count > 0 ? rows.reduce((s, r) => s + r.rating, 0) / count : null;
    await prisma.organization.update({
      where: { id: org.id },
      data: { avgRating: avg, reviewCount: count },
    });
  }
  console.log('Recalculated org ratings');

  for (const [volIndex, badgeIds] of TOP3_BADGES) {
    const uid = volunteerUsers[volIndex].id;
    for (const bid of badgeIds) {
      await prisma.userBadge.upsert({
        where: { userId_badgeId: { userId: uid, badgeId: bid } },
        create: { userId: uid, badgeId: bid, earnedAt: new Date() },
        update: {},
      });
    }
  }
  console.log('Assigned badges to top-3 seed volunteers');

  for (let vi = 0; vi < volunteerUsers.length; vi++) {
    const target = SEED_VOLUNTEERS[vi].targetHours;
    await prisma.user.update({
      where: { id: volunteerUsers[vi].id },
      data: { impactHours: target },
    });
  }

  const WAITLIST_DEMO_PLANS: { opportunityId: string; approved: number[]; waitlisted: number[] }[] = [
    { opportunityId: 'seed-opp-030', approved: [0, 1, 2, 3, 4, 5], waitlisted: [6, 7] },
    { opportunityId: 'seed-opp-024', approved: [0, 1, 2, 3], waitlisted: [4] },
  ];
  const waitlistDemoOpportunityIds = new Set(WAITLIST_DEMO_PLANS.map((plan) => plan.opportunityId));

  const futureOpps = OPPORTUNITIES.filter((o) => !o.isPast);
  let fi = 0;
  for (const o of futureOpps) {
    if (waitlistDemoOpportunityIds.has(o.id)) {
      fi++;
      continue;
    }

    for (let v = 0; v < 3; v++) {
      const vol = volunteerUsers[(fi + v) % volunteerUsers.length];
      const st = v === 0 ? ApplicationStatus.APPROVED : v === 1 ? ApplicationStatus.PENDING : ApplicationStatus.PENDING;
      await prisma.application.upsert({
        where: { opportunityId_volunteerId: { opportunityId: o.id, volunteerId: vol.id } },
        create: {
          opportunityId: o.id,
          volunteerId: vol.id,
          status: st,
          appliedDate: new Date(),
          method: 'ONE_CLICK',
        },
        update: { status: st },
      });
    }
    fi++;
  }

  for (const plan of WAITLIST_DEMO_PLANS) {
    const opportunity = OPPORTUNITIES.find((o) => o.id === plan.opportunityId);
    if (!opportunity) continue;

    for (const volIndex of plan.approved) {
      const vol = volunteerUsers[volIndex];
      if (!vol) continue;
      await prisma.application.upsert({
        where: { opportunityId_volunteerId: { opportunityId: plan.opportunityId, volunteerId: vol.id } },
        create: {
          opportunityId: plan.opportunityId,
          volunteerId: vol.id,
          status: ApplicationStatus.APPROVED,
          appliedDate: new Date('2026-05-01T10:00:00Z'),
          method: 'FORM',
        },
        update: { status: ApplicationStatus.APPROVED, waitlistPosition: null },
      });
    }

    for (let idx = 0; idx < plan.waitlisted.length; idx++) {
      const vol = volunteerUsers[plan.waitlisted[idx]];
      if (!vol) continue;
      await prisma.application.upsert({
        where: { opportunityId_volunteerId: { opportunityId: plan.opportunityId, volunteerId: vol.id } },
        create: {
          opportunityId: plan.opportunityId,
          volunteerId: vol.id,
          status: ApplicationStatus.WAITLISTED,
          appliedDate: new Date('2026-05-02T10:00:00Z'),
          method: 'FORM',
          waitlistPosition: idx + 1,
        },
        update: { status: ApplicationStatus.WAITLISTED, waitlistPosition: idx + 1 },
      });
    }

    await prisma.opportunity.update({
      where: { id: plan.opportunityId },
      data: { spotsFilled: Math.min(opportunity.spotsTotal, plan.approved.length) },
    });
  }

  const demoOpportunityId = 'seed-opp-017';
  const demoVolunteer = volunteerUsers[7];
  if (demoVolunteer) {
    const demoApplication = await prisma.application.upsert({
      where: {
        opportunityId_volunteerId: {
          opportunityId: demoOpportunityId,
          volunteerId: demoVolunteer.id,
        },
      },
      create: {
        opportunityId: demoOpportunityId,
        volunteerId: demoVolunteer.id,
        status: ApplicationStatus.PENDING,
        appliedDate: new Date('2026-04-20T10:00:00Z'),
        method: 'FORM',
        formPayload: {
          phone: '+7 (900) 000-20-26',
          telegram: '@demo_volunteer',
          motivation: 'Хочу помочь провести эко-квест для школьников и умею работать с группами.',
          availability: 'Готов(а) участвовать весь день мероприятия',
        },
        createdAt: new Date('2026-04-20T10:00:00Z'),
      },
      update: {
        status: ApplicationStatus.PENDING,
        appliedDate: new Date('2026-04-20T10:00:00Z'),
        method: 'FORM',
        formPayload: {
          phone: '+7 (900) 000-20-26',
          telegram: '@demo_volunteer',
          motivation: 'Хочу помочь провести эко-квест для школьников и умею работать с группами.',
          availability: 'Готов(а) участвовать весь день мероприятия',
        },
        waitlistPosition: null,
      },
    });

    await prisma.conversation.upsert({
      where: { applicationId: demoApplication.id },
      create: {
        applicationId: demoApplication.id,
        volunteerId: demoVolunteer.id,
        organizerId: organizer.id,
        opportunityId: demoOpportunityId,
      },
      update: {
        volunteerId: demoVolunteer.id,
        organizerId: organizer.id,
        opportunityId: demoOpportunityId,
      },
    });
  }
  console.log('Added future opportunity applications');

  console.log('');
  console.log('--- Лидерборд (seed): impactHours = целевые часы; очки демо = hours*10 + badges*50 для топ-3 ---');
  for (let i = 0; i < volunteerUsers.length; i++) {
    const bc = i < 3 ? TOP3_BADGES.find((t) => t[0] === i)?.[1].length ?? 0 : 0;
    const pts = SEED_VOLUNTEERS[i].targetHours * 10 + bc * 50;
    console.log(
      `  ${SEED_VOLUNTEERS[i].name}: ${SEED_VOLUNTEERS[i].targetHours} ч., бейджей (топ): ${i < 3 ? bc : 0}, очки≈${pts}`,
    );
  }

  // ─── Seed challenges ──────────────────────────────────────────────────────
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
  const thirtyDaysLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const SEED_CHALLENGES = [
    {
      id: 'challenge-ecology-30',
      title: '30 дней экологии',
      description: 'Накопите 20 часов волонтёрства в экологических проектах за текущий месяц. Вместе мы изменим планету!',
      emoji: '🌿',
      category: 'ecology',
      goalType: 'hours',
      goalValue: 20,
      startDate: monthStart,
      endDate: monthEnd,
    },
    {
      id: 'challenge-new-sprint',
      title: 'Новый волонтёрский спринт',
      description: 'Завершите 3 проекта за 30 дней и докажите, что вы настоящий профессионал добровольчества.',
      emoji: '🚀',
      category: null,
      goalType: 'projects',
      goalValue: 3,
      startDate: now,
      endDate: thirtyDaysLater,
    },
    {
      id: 'challenge-city-helper',
      title: 'Городской помощник',
      description: 'Поучаствуйте в волонтёрстве в 3 разных категориях и покажите свою универсальность.',
      emoji: '🏙️',
      category: null,
      goalType: 'categories',
      goalValue: 3,
      startDate: monthStart,
      endDate: monthEnd,
    },
    {
      id: 'challenge-weekend-warrior',
      title: 'Воин выходного дня',
      description: 'Примите участие в 5 событиях за месяц. Каждые выходные — новая возможность помочь.',
      emoji: '⚡',
      category: null,
      goalType: 'projects',
      goalValue: 5,
      startDate: monthStart,
      endDate: monthEnd,
    },
    {
      id: 'challenge-streak-master',
      title: 'Мастер серий',
      description: 'Поддерживайте стрик активности 14 дней подряд и получите редкий бейдж.',
      emoji: '🔥',
      category: null,
      goalType: 'streak',
      goalValue: 14,
      startDate: now,
      endDate: thirtyDaysLater,
    },
  ];

  for (const ch of SEED_CHALLENGES) {
    await prisma.challenge.upsert({
      where: { id: ch.id },
      create: ch,
      update: {
        title: ch.title,
        description: ch.description,
        emoji: ch.emoji,
        category: ch.category,
        goalType: ch.goalType,
        goalValue: ch.goalValue,
        startDate: ch.startDate,
        endDate: ch.endDate,
      },
    });
  }
  console.log('Seeded 5 challenges');

  // ─── Seed stories ────────────────────────────────────────────────────────
  const SEED_STORIES = [
    { id: 'story-1', title: 'Как мы спасли парк Сокольники', content: 'Волонтёры собрали более 500 кг мусора за один день. Парк стал заметно чище, а жители района были очень благодарны.', orgIdx: 2, oppIdx: 0, authorIdx: 0 },
    { id: 'story-2', title: 'Маленькие читатели — большие мечты', content: 'Дети были в восторге от интерактивного чтения. Некоторые ребята впервые держали книгу в руках. Незабываемый опыт!', orgIdx: 2, oppIdx: 1, authorIdx: 2 },
    { id: 'story-3', title: 'Каждый пёс заслуживает любовь', content: 'За день в приюте мы выгуляли 30 собак, вычистили 15 вольеров и нашли семью для двух щенков. Настоящее счастье!', orgIdx: 4, oppIdx: 2, authorIdx: 4 },
    { id: 'story-4', title: 'Первый день навигации в больнице', content: 'Команда помогла семьям быстрее найти нужные кабинеты и спокойно пройти регистрацию. Родители говорили, что рядом с волонтёрами тревоги стало меньше.', orgIdx: 0, oppIdx: 20, authorIdx: 6 },
    { id: 'story-5', title: 'Как сайт НКО стал понятнее', content: 'После аудита команда фонда получила короткий список правок: мобильная форма, тексты кнопок и доступность. Через неделю часть улучшений уже появилась на сайте.', orgIdx: 8, oppIdx: 22, authorIdx: 7 },
    { id: 'story-6', title: 'Подростки защитили свои первые проекты', content: 'Наставники помогли ребятам собрать идеи в реальные планы: кто-то придумал школьный обмен книгами, а кто-то — карту безопасных маршрутов района.', orgIdx: 6, oppIdx: 39, authorIdx: 8 },
  ];
  for (const s of SEED_STORIES) {
    await prisma.story.upsert({
      where: { id: s.id },
      create: {
        id: s.id,
        organizationId: organizationForSeedIndex(s.orgIdx).id,
        authorId: volunteerUsers[s.authorIdx].id,
        title: s.title,
        content: s.content,
        opportunityId: OPPORTUNITIES[s.oppIdx].id,
        taggedUserIds: [],
        images: [],
        isPublished: true,
      },
      update: { title: s.title, content: s.content, organizationId: organizationForSeedIndex(s.orgIdx).id },
    });
  }
  console.log(`Seeded ${SEED_STORIES.length} stories`);

  // ─── Seed Volunteer DNA results ──────────────────────────────────────────
  const DNA_SEEDS: { volIdx: number; type: 'LEADER' | 'EXECUTOR' | 'CREATOR' | 'ORGANIZER' | 'MEDIATOR'; scores: number[] }[] = [
    { volIdx: 0, type: 'LEADER', scores: [0.9, 0.5, 0.6, 0.7, 0.8] },
    { volIdx: 1, type: 'CREATOR', scores: [0.4, 0.5, 0.9, 0.6, 0.3] },
    { volIdx: 2, type: 'EXECUTOR', scores: [0.5, 0.9, 0.4, 0.6, 0.5] },
  ];
  for (const d of DNA_SEEDS) {
    const uid = volunteerUsers[d.volIdx].id;
    await prisma.volunteerDNA.upsert({
      where: { userId: uid },
      create: {
        userId: uid,
        dnaType: d.type,
        leaderScore: d.scores[0],
        executorScore: d.scores[1],
        creatorScore: d.scores[2],
        organizerScore: d.scores[3],
        mediatorScore: d.scores[4],
        answers: { seeded: true },
      },
      update: { dnaType: d.type },
    });
  }
  console.log(`Seeded ${DNA_SEEDS.length} DNA profiles`);

  // ─── Seed skill offers / requests ────────────────────────────────────────
  const SKILL_OFFERS = [
    { volIdx: 1, skillName: 'Web Development', description: 'Помогу с вёрсткой сайта НКО', hoursAvail: 10, category: 'IT' },
    { volIdx: 3, skillName: 'Медицина', description: 'Консультации по первой помощи', hoursAvail: 8, category: 'health' },
    { volIdx: 0, skillName: 'Педагогика', description: 'Проведу занятия для детей 6-12 лет', hoursAvail: 15, category: 'education' },
  ];
  for (const so of SKILL_OFFERS) {
    const uid = volunteerUsers[so.volIdx].id;
    const existing = await prisma.skillOffer.findFirst({ where: { userId: uid, skillName: so.skillName } });
    if (!existing) {
      await prisma.skillOffer.create({
        data: { userId: uid, skillName: so.skillName, description: so.description, hoursAvail: so.hoursAvail, category: so.category, remote: true },
      });
    }
  }
  const SKILL_REQUESTS = [
    { orgIdx: 0, skillName: 'Web Development', description: 'Нужна помощь с сайтом фонда', hoursNeeded: 20 },
    { orgIdx: 2, skillName: 'Графический дизайн', description: 'Дизайн плакатов для экоакции', hoursNeeded: 10 },
  ];
  for (const sr of SKILL_REQUESTS) {
    const orgId = organizationForSeedIndex(sr.orgIdx).id;
    const existing = await prisma.skillRequest.findFirst({ where: { orgId, skillName: sr.skillName } });
    if (!existing) {
      await prisma.skillRequest.create({
        data: { orgId, skillName: sr.skillName, description: sr.description, hoursNeeded: sr.hoursNeeded },
      });
    }
  }
  console.log('Seeded skill offers and requests');

  console.log('');
  console.log(`Demo data: ${ORGANIZATIONS.length} orgs, ${OPPORTUNITIES.length} opportunities, ${SEED_VOLUNTEERS.length} volunteers, hours, reviews, badges, 5 challenges, stories, DNA, skills — OK`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
