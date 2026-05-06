import {
  PrismaClient,
  UserRole,
  UserStatus,
  ApplicationStatus,
  OpportunityType,
  OrgMemberRole,
  OrgConversationPriority,
  OrgConversationState,
  OrgVerificationStatus,
  ModerationReportStatus,
  ModerationTargetType,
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
  'medicine',
  'urban',
  'education',
  'culture',
  'social',
  'sport',
  'events',
  'online',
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
  { email: 'moderator.demo001@dobro.local', password: 'VolunexMod2026!', name: 'Светлана Модераторова', role: UserRole.MODERATOR },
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

type OrganizerSeed = {
  email: string;
  name: string;
  city: string;
  skills: string[];
  bio: string;
};

const BASE_SEED_ORGANIZERS: OrganizerSeed[] = [
  {
    email: 'rkk.organizer@dobro.local',
    name: 'Город здоровья',
    city: 'Москва',
    skills: ['здоровье', 'донорство', 'первая помощь'],
    bio: 'Демо-профиль центра «Город здоровья»: донорские, медицинские и обучающие инициативы.',
  },
  {
    email: 'victory.organizer@dobro.local',
    name: 'Память города',
    city: 'Москва',
    skills: ['события', 'история', 'городские команды'],
    bio: 'Демо-профиль сообщества «Память города»: городские события, культура и работа с командами.',
  },
  {
    email: 'animals.organizer@dobro.local',
    name: 'Дом хвостов Казань',
    city: 'Казань',
    skills: ['животные', 'приюты', 'забота'],
    bio: 'Демо-профиль приюта «Дом хвостов Казань»: уход, выгул и адаптация питомцев.',
  },
  {
    email: 'teplo.organizer@dobro.local',
    name: 'Тепло рядом',
    city: 'Екатеринбург',
    skills: ['социальная помощь', 'пожилые', 'документы НКО'],
    bio: 'Демо-профиль городской помощи «Тепло рядом»: поддержка пожилых, семей и небольших НКО.',
  },
];

const ADDITIONAL_SEED_ORGANIZERS: OrganizerSeed[] = [
  {
    email: 'organizer.demo001@dobro.local',
    name: 'Лапа рядом',
    city: 'Москва',
    skills: ['животные', 'приюты', 'фото животных'],
    bio: 'Демо-профиль московского проекта «Лапа рядом»: приюты, выгул, социализация и помощь с кормом.',
  },
  {
    email: 'organizer.demo002@dobro.local',
    name: 'Дом хвостов',
    city: 'Москва',
    skills: ['животные', 'ветеринария', 'логистика'],
    bio: 'Демо-профиль приюта «Дом хвостов»: спокойная помощь животным и подготовка к пристройству.',
  },
  {
    email: 'organizer.demo003@dobro.local',
    name: 'Зелёный город',
    city: 'Москва',
    skills: ['экология', 'городские сады', 'раздельный сбор'],
    bio: 'Демо-профиль экоцентра «Зелёный город»: субботники, деревья, дворы и просветительские события.',
  },
  {
    email: 'organizer.demo004@dobro.local',
    name: 'Чистый берег',
    city: 'Санкт-Петербург',
    skills: ['экология', 'реки', 'события'],
    bio: 'Демо-профиль инициативы «Чистый берег»: уборки берегов, раздельный сбор и городские экоуроки.',
  },
  {
    email: 'organizer.demo005@dobro.local',
    name: 'Наставники будущего',
    city: 'Москва',
    skills: ['дети', 'образование', 'наставничество'],
    bio: 'Демо-профиль фонда «Наставники будущего»: поддержка школьников, кружки и карьерные встречи.',
  },
  {
    email: 'organizer.demo006@dobro.local',
    name: 'Культурный мост',
    city: 'Санкт-Петербург',
    skills: ['культура', 'музеи', 'архивы'],
    bio: 'Демо-профиль центра «Культурный мост»: музейные события, архивы и семейные экскурсии.',
  },
  {
    email: 'organizer.demo007@dobro.local',
    name: 'Спорт рядом',
    city: 'Екатеринбург',
    skills: ['спорт', 'инклюзия', 'мероприятия'],
    bio: 'Демо-профиль команды «Спорт рядом»: забеги, турниры и городские спортивные события.',
  },
  {
    email: 'organizer.demo008@dobro.local',
    name: 'Добрые маршруты',
    city: 'Новосибирск',
    skills: ['социальная помощь', 'логистика', 'город'],
    bio: 'Демо-профиль проекта «Добрые маршруты»: доставка помощи, сопровождение и городская навигация.',
  },
  {
    email: 'organizer.demo009@dobro.local',
    name: 'Серебряный век',
    city: 'Москва',
    skills: ['пожилые', 'цифровая грамотность', 'поддержка'],
    bio: 'Демо-профиль центра «Серебряный век»: поддержка старших жителей, звонки и обучение цифровым сервисам.',
  },
  {
    email: 'organizer.demo010@dobro.local',
    name: 'Городской урожай',
    city: 'Казань',
    skills: ['экология', 'городские сады', 'семьи'],
    bio: 'Демо-профиль инициативы «Городской урожай»: дворовые сады, компостирование и семейные экоакции.',
  },
  {
    email: 'organizer.demo011@dobro.local',
    name: 'Волонтёрский центр Север',
    city: 'Санкт-Петербург',
    skills: ['события', 'координация', 'городские команды'],
    bio: 'Демо-профиль городского центра «Север»: заявки, команды, массовые события и обучение новичков.',
  },
  {
    email: 'organizer.demo012@dobro.local',
    name: 'Онлайн-наставники',
    city: 'Москва',
    skills: ['онлайн', 'образование', 'менторство'],
    bio: 'Демо-профиль команды «Онлайн-наставники»: удалённые уроки, тексты, дизайн и помощь НКО из дома.',
  },
  {
    email: 'organizer.demo013@dobro.local',
    name: 'Точка помощи',
    city: 'Екатеринбург',
    skills: ['гуманитарная помощь', 'склад', 'семьи'],
    bio: 'Демо-профиль гуманитарного центра «Точка помощи»: наборы, склад, доставка и поддержка семей.',
  },
  {
    email: 'organizer.demo014@dobro.local',
    name: 'Сибирская школа добра',
    city: 'Новосибирск',
    skills: ['образование', 'культура', 'подростки'],
    bio: 'Демо-профиль «Сибирской школы добра»: лекции, культурные проекты и наставничество для подростков.',
  },
  {
    email: 'organizer.demo015@dobro.local',
    name: 'Маршрут здоровья',
    city: 'Казань',
    skills: ['медицина', 'здоровье', 'пациенты'],
    bio: 'Демо-профиль проекта «Маршрут здоровья»: поликлиники, донорские акции и школы здоровья.',
  },
];

const SEED_ORGANIZERS: OrganizerSeed[] = [...BASE_SEED_ORGANIZERS, ...ADDITIONAL_SEED_ORGANIZERS];

/** 21 волонтёр: целевые часы для лидерборда и demo-flow (разброс 5–120) */
type VolunteerSeed = {
  email: string;
  name: string;
  city: string;
  skills: string[];
  targetHours: number;
};

const BASE_SEED_VOLUNTEERS: VolunteerSeed[] = [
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

const ADDITIONAL_VOLUNTEER_PROFILES: Array<Omit<VolunteerSeed, 'email'>> = [
  { name: 'Анна Волонтёрова', city: 'Москва', skills: ['животные', 'собаки', 'приют'], targetHours: 64 },
  { name: 'Михаил Добров', city: 'Москва', skills: ['экология', 'субботники', 'раздельный сбор'], targetHours: 58 },
  { name: 'Мария Соколова', city: 'Москва', skills: ['дети', 'математика', 'наставничество'], targetHours: 72 },
  { name: 'Иван Помогайкин', city: 'Москва', skills: ['пожилые', 'доставка', 'сопровождение'], targetHours: 44 },
  { name: 'Елена Северова', city: 'Москва', skills: ['медицина', 'донорство', 'регистрация'], targetHours: 51 },
  { name: 'Алексей Лучин', city: 'Казань', skills: ['животные', 'логистика', 'фото'], targetHours: 38 },
  { name: 'Наталья Ветрова', city: 'Санкт-Петербург', skills: ['экология', 'реки', 'просвещение'], targetHours: 47 },
  { name: 'Кирилл Мостов', city: 'Санкт-Петербург', skills: ['культура', 'музеи', 'архив'], targetHours: 33 },
  { name: 'Полина Ритмова', city: 'Екатеринбург', skills: ['спорт', 'регистрация', 'инклюзия'], targetHours: 29 },
  { name: 'Денис Заботин', city: 'Екатеринбург', skills: ['социальная помощь', 'склад', 'логистика'], targetHours: 41 },
  { name: 'Оксана Лекторова', city: 'Новосибирск', skills: ['образование', 'подростки', 'лекции'], targetHours: 35 },
  { name: 'Роман Сибирцев', city: 'Новосибирск', skills: ['культура', 'тексты', 'экскурсии'], targetHours: 26 },
  { name: 'Валерия Онлайн', city: 'Москва', skills: ['онлайн', 'английский язык', 'тексты'], targetHours: 22 },
  { name: 'Григорий Новиков', city: 'Казань', skills: ['без опыта', 'животные', 'выходные'], targetHours: 12 },
  { name: 'Алина Тихая', city: 'Москва', skills: ['звонки', 'пожилые', 'эмпатия'], targetHours: 18 },
  { name: 'София Клёнова', city: 'Москва', skills: ['экология', 'деревья', 'карты'], targetHours: 25 },
  { name: 'Пётр Медведев', city: 'Санкт-Петербург', skills: ['события', 'координация', 'культура'], targetHours: 31 },
  { name: 'Ирина Заречная', city: 'Казань', skills: ['медицина', 'пациенты', 'навигация'], targetHours: 39 },
  { name: 'Тимур Камалов', city: 'Казань', skills: ['экология', 'дети', 'игры'], targetHours: 20 },
  { name: 'Кристина Уральская', city: 'Екатеринбург', skills: ['дети', 'спорт', 'праздники'], targetHours: 24 },
  { name: 'Максим Ясный', city: 'Новосибирск', skills: ['онлайн', 'дизайн', 'презентации'], targetHours: 16 },
  { name: 'Людмила Добрая', city: 'Москва', skills: ['пожилые', 'цифровая грамотность', 'терпение'], targetHours: 37 },
  { name: 'Артур Садов', city: 'Москва', skills: ['городские сады', 'экология', 'выходные'], targetHours: 28 },
  { name: 'Виктория Светлова', city: 'Санкт-Петербург', skills: ['дети', 'чтение', 'театр'], targetHours: 17 },
  { name: 'Никита Ладный', city: 'Екатеринбург', skills: ['здоровье', 'забег', 'регистрация'], targetHours: 27 },
  { name: 'Ева Платонова', city: 'Новосибирск', skills: ['животные', 'фото', 'соцсети'], targetHours: 14 },
  { name: 'Семён Вечеров', city: 'Москва', skills: ['вечером', 'социальная помощь', 'склад'], targetHours: 19 },
  { name: 'Диана Бережная', city: 'Санкт-Петербург', skills: ['пожилые', 'сопровождение', 'звонки'], targetHours: 21 },
  { name: 'Матвей Орлов', city: 'Казань', skills: ['спорт', 'события', 'медиа'], targetHours: 13 },
  { name: 'Анастасия Учёнова', city: 'Новосибирск', skills: ['математика', 'проверка заданий', 'онлайн'], targetHours: 11 },
  { name: 'Фёдор Начинаев', city: 'Москва', skills: ['без опыта', 'выходные', 'животные'], targetHours: 4 },
  { name: 'Ольга Первыйшаг', city: 'Санкт-Петербург', skills: ['без опыта', 'экология', 'события'], targetHours: 3 },
  { name: 'Лев Новичков', city: 'Казань', skills: ['без опыта', 'корм', 'приют'], targetHours: 2 },
  { name: 'Мила Стартова', city: 'Екатеринбург', skills: ['без опыта', 'дети', 'спорт'], targetHours: 2 },
  { name: 'Яна Нулевая', city: 'Москва', skills: ['онлайн', 'тексты'], targetHours: 0 },
  { name: 'Борис Спокойный', city: 'Новосибирск', skills: ['культура'], targetHours: 0 },
  { name: 'Вера Холодныйстарт', city: 'Казань', skills: ['животные'], targetHours: 0 },
  { name: 'Илья Новаяроль', city: 'Санкт-Петербург', skills: ['экология'], targetHours: 0 },
  { name: 'Тамара Пробная', city: 'Екатеринбург', skills: ['социальная помощь'], targetHours: 0 },
];

const ADDITIONAL_SEED_VOLUNTEERS: VolunteerSeed[] = ADDITIONAL_VOLUNTEER_PROFILES.map((profile, index) => ({
  email: `vol.demo${String(index + 1).padStart(3, '0')}@dobro.local`,
  ...profile,
}));

const SEED_VOLUNTEERS: VolunteerSeed[] = [...BASE_SEED_VOLUNTEERS, ...ADDITIONAL_SEED_VOLUNTEERS];

/** Топ-3: id бейджей из таблицы BADGES ниже */
const TOP3_BADGES: [number, string[]][] = [
  [0, ['hours_100', 'top_volunteer', 'certificate_1']],
  [1, ['hours_50', 'applications_10']],
  [2, ['hours_50', 'categories_3']],
];

type OrganizationSeed = {
  id: string;
  name: string;
  address: string;
  contactEmail: string;
  contactPhone?: string;
  ownerEmail: string;
  isVerified?: boolean;
};

const BASE_ORGANIZATIONS: OrganizationSeed[] = [
  {
    id: 'seed-org-rkk',
    name: 'Город здоровья',
    address: 'Москва, демо-центр здоровья, зал 1',
    contactEmail: 'health@dobro.local',
    contactPhone: '+7 (000) 000-00-01',
    ownerEmail: 'rkk.organizer@dobro.local',
    isVerified: true,
  },
  {
    id: 'seed-org-pobedy',
    name: 'Память города',
    address: 'Москва, демо-пространство истории',
    contactEmail: 'memory@dobro.local',
    contactPhone: '+7 (000) 000-00-02',
    ownerEmail: 'victory.organizer@dobro.local',
    isVerified: true,
  },
  {
    id: 'seed-org-dobry-gorod',
    name: 'Добрый город',
    address: 'Санкт-Петербург, демо-центр городских проектов',
    contactEmail: 'hello@dobro.local',
    ownerEmail: 'organizer@volunex.local',
    isVerified: true,
  },
  {
    id: 'seed-org-teplo',
    name: 'Тепло рядом',
    address: 'Екатеринбург, демо-центр социальной помощи',
    contactEmail: 'teplo@dobro.local',
    contactPhone: '+7 (000) 000-00-04',
    ownerEmail: 'teplo.organizer@dobro.local',
    isVerified: true,
  },
  {
    id: 'seed-org-animals',
    name: 'Дом хвостов Казань',
    address: 'Казань, демо-приют Лучик',
    contactEmail: 'tails-kazan@dobro.local',
    ownerEmail: 'animals.organizer@dobro.local',
    isVerified: true,
  },
];

const ADDITIONAL_ORGANIZATIONS: OrganizationSeed[] = [
  { id: 'seed-org-lapa-ryadom', name: 'Лапа рядом', address: 'Москва, демо-приют Северный', contactEmail: 'lapa@dobro.local', contactPhone: '+7 (000) 000-00-05', ownerEmail: 'organizer.demo001@dobro.local', isVerified: true },
  { id: 'seed-org-dom-hvostov', name: 'Дом хвостов', address: 'Москва, демо-центр помощи животным', contactEmail: 'tails@dobro.local', contactPhone: '+7 (000) 000-00-06', ownerEmail: 'organizer.demo002@dobro.local', isVerified: true },
  { id: 'seed-org-zeleny-gorod', name: 'Зелёный город', address: 'Москва, демо-экоцентр', contactEmail: 'green@dobro.local', ownerEmail: 'organizer.demo003@dobro.local', isVerified: true },
  { id: 'seed-org-chisty-bereg', name: 'Чистый берег', address: 'Санкт-Петербург, демо-экоштаб', contactEmail: 'shore@dobro.local', ownerEmail: 'organizer.demo004@dobro.local', isVerified: false },
  { id: 'seed-org-nastavniki', name: 'Наставники будущего', address: 'Москва, демо-центр наставничества', contactEmail: 'mentors@dobro.local', ownerEmail: 'organizer.demo005@dobro.local', isVerified: true },
  { id: 'seed-org-kulturny-most', name: 'Культурный мост', address: 'Санкт-Петербург, демо-культурный центр', contactEmail: 'culture@dobro.local', ownerEmail: 'organizer.demo006@dobro.local', isVerified: true },
  { id: 'seed-org-sport-ryadom', name: 'Спорт рядом', address: 'Екатеринбург, демо-спортштаб', contactEmail: 'sport@dobro.local', ownerEmail: 'organizer.demo007@dobro.local', isVerified: true },
  { id: 'seed-org-dobrye-marshruty', name: 'Добрые маршруты', address: 'Новосибирск, демо-логистический центр', contactEmail: 'routes@dobro.local', ownerEmail: 'organizer.demo008@dobro.local', isVerified: false },
  { id: 'seed-org-serebryany-vek', name: 'Серебряный век', address: 'Москва, демо-центр старшего поколения', contactEmail: 'silver@dobro.local', ownerEmail: 'organizer.demo009@dobro.local', isVerified: true },
  { id: 'seed-org-gorodskoy-urozhay', name: 'Городской урожай', address: 'Казань, демо-городской сад', contactEmail: 'harvest@dobro.local', ownerEmail: 'organizer.demo010@dobro.local', isVerified: false },
  { id: 'seed-org-center-sever', name: 'Волонтёрский центр Север', address: 'Санкт-Петербург, демо-волонтёрский центр', contactEmail: 'sever@dobro.local', ownerEmail: 'organizer.demo011@dobro.local', isVerified: true },
  { id: 'seed-org-online-mentors', name: 'Онлайн-наставники', address: 'Удалённо, demo workspace', contactEmail: 'online@dobro.local', ownerEmail: 'organizer.demo012@dobro.local', isVerified: true },
  { id: 'seed-org-tochka-pomoschi', name: 'Точка помощи', address: 'Екатеринбург, демо-гуманитарный склад', contactEmail: 'aid@dobro.local', ownerEmail: 'organizer.demo013@dobro.local', isVerified: false },
  { id: 'seed-org-sibir-school', name: 'Сибирская школа добра', address: 'Новосибирск, демо-образовательный центр', contactEmail: 'school@dobro.local', ownerEmail: 'organizer.demo014@dobro.local', isVerified: true },
  { id: 'seed-org-health-route', name: 'Маршрут здоровья', address: 'Казань, демо-центр здоровья', contactEmail: 'route-health@dobro.local', ownerEmail: 'organizer.demo015@dobro.local', isVerified: true },
];

const ORGANIZATIONS: OrganizationSeed[] = [...BASE_ORGANIZATIONS, ...ADDITIONAL_ORGANIZATIONS];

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
  return ORGANIZATIONS[orgIndex] ?? ORGANIZATIONS[ORG_INDEX_MAP[orgIndex] ?? orgIndex] ?? ORGANIZATIONS[2];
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
  state?: 'active' | 'draft' | 'hidden' | 'closed' | 'archived';
  hiddenReason?: string;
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

const CITY_NAMES = ['Москва', 'Санкт-Петербург', 'Казань', 'Екатеринбург', 'Новосибирск'];

const MATRIX_CATEGORIES = [
  'animals',
  'ecology',
  'children',
  'elderly',
  'health',
  'medicine',
  'education',
  'culture',
  'sport',
  'social',
  'events',
  'online',
];

const CATEGORY_TAGS: Record<string, string[]> = {
  animals: ['животные', 'приют', 'собаки', 'кошки', 'без опыта'],
  ecology: ['экология', 'выходные', 'раздельный сбор', 'парк', 'без опыта'],
  children: ['дети', 'подростки', 'наставничество', 'образование'],
  elderly: ['пожилые', 'пенсионеры', 'поддержка', 'сопровождение'],
  health: ['здоровье', 'донорство', 'регистрация', 'пациенты'],
  medicine: ['медицина', 'поликлиника', 'пациенты', 'навигация'],
  education: ['образование', 'уроки', 'лекции', 'наставник'],
  culture: ['культура', 'музей', 'архив', 'экскурсия'],
  sport: ['спорт', 'забег', 'турнир', 'регистрация'],
  social: ['социальная помощь', 'семьи', 'склад', 'доставка'],
  events: ['мероприятия', 'координация', 'регистрация', 'выходные'],
  online: ['онлайн', 'удаленно', 'из дома', 'вечером'],
};

const CATEGORY_TITLE_PREFIX: Record<string, string> = {
  animals: 'Помощь животным',
  ecology: 'Эко-акция',
  children: 'Поддержка детей',
  elderly: 'Помощь пожилым',
  health: 'Волонтёры здоровья',
  medicine: 'Медицинская навигация',
  education: 'Образовательная встреча',
  culture: 'Культурное событие',
  sport: 'Спортивное событие',
  social: 'Социальная помощь',
  events: 'Городское событие',
  online: 'Онлайн-волонтёрство',
};

function orgIndexForCategory(category: string, cityIdx: number): number {
  if (category === 'animals') return cityIdx === 2 ? 4 : cityIdx === 0 ? 5 : 6;
  if (category === 'ecology') return cityIdx === 1 ? 8 : cityIdx === 2 ? 14 : 7;
  if (category === 'children' || category === 'education') return cityIdx === 4 ? 18 : 9;
  if (category === 'elderly') return cityIdx === 0 ? 13 : 3;
  if (category === 'health' || category === 'medicine') return cityIdx === 2 ? 19 : 0;
  if (category === 'culture') return cityIdx === 1 ? 10 : 18;
  if (category === 'sport') return 11;
  if (category === 'social') return cityIdx === 4 ? 12 : 15;
  if (category === 'events') return cityIdx === 1 ? 16 : 2;
  if (category === 'online') return 17;
  return 2;
}

function cityLocation(cityIdx: number, category: string, variant: number): string {
  const city = CITY_NAMES[cityIdx];
  if (category === 'online') return `Удаленно, команда ${city}`;
  const placeByCategory: Record<string, string> = {
    animals: variant % 2 === 0 ? 'демо-приют' : 'городская площадка пристройства',
    ecology: variant % 2 === 0 ? 'парк' : 'набережная',
    children: variant % 2 === 0 ? 'семейный центр' : 'школьный коворкинг',
    elderly: variant % 2 === 0 ? 'центр старшего поколения' : 'районный штаб помощи',
    health: variant % 2 === 0 ? 'донорский пункт' : 'школа здоровья',
    medicine: variant % 2 === 0 ? 'поликлиника' : 'больничный корпус',
    education: variant % 2 === 0 ? 'лекторий' : 'молодёжный центр',
    culture: variant % 2 === 0 ? 'музей' : 'культурный центр',
    sport: variant % 2 === 0 ? 'стадион' : 'городской парк',
    social: variant % 2 === 0 ? 'гуманитарный склад' : 'центр помощи семьям',
    events: variant % 2 === 0 ? 'волонтёрский штаб' : 'городская площадка',
  };
  return `${city}, ${placeByCategory[category] ?? 'демо-площадка'}`;
}

function futureDate(seed: number, weekend: boolean): string {
  const base = Date.UTC(2026, 4, 9);
  const day = weekend ? seed * 7 + (seed % 2) : seed * 5 + 3;
  return new Date(base + day * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function categoryTarget(cityIdx: number, category: string): number {
  if (cityIdx === 0) {
    if (category === 'animals') return 8;
    if (category === 'ecology' || category === 'children') return 6;
    if (category === 'elderly' || category === 'health' || category === 'medicine') return 4;
    return 4;
  }
  if (cityIdx === 2 && category === 'animals') return 4;
  return 2;
}

function isPublicActiveSeedOpportunity(opp: OppSeed): boolean {
  return !opp.isPast && !opp.state;
}

function withOpportunityIds(items: Array<Omit<OppSeed, 'id'>>, startNumber: number): OppSeed[] {
  return items.map((item, index) => ({
    id: `seed-opp-${String(startNumber + index).padStart(3, '0')}`,
    ...item,
  }));
}

const REQUIRED_DEMO_OPPORTUNITY_DATA: Array<Omit<OppSeed, 'id'>> = [
  { title: 'Помощь в приюте для собак в Москве', orgIndex: 5, location: 'Москва, демо-приют Северный', cityIdx: 0, date: '2026-05-23', type: OpportunityType.Event, description: 'Нужны волонтёры для уборки вольеров, кормления и спокойного общения с собаками. Координатор проводит инструктаж, опыт не требуется, можно прийти на короткую смену в выходной.', category: 'animals', spotsTotal: 18, spotsFilled: 6, tags: ['животные', 'собаки', 'приют', 'без опыта', 'выходные'], isPast: false },
  { title: 'Котокафе: социализация животных', orgIndex: 6, location: 'Москва, котокафе при демо-приюте', cityIdx: 0, date: '2026-05-24', type: OpportunityType.Event, description: 'Волонтёры помогают кошкам привыкнуть к людям: играют, наблюдают за поведением и делают короткие заметки для кураторов. Подойдёт новичкам, которые готовы соблюдать тихий режим.', category: 'animals', spotsTotal: 12, spotsFilled: 5, tags: ['животные', 'кошки', 'социализация', 'без опыта', 'выходные'], isPast: false },
  { title: 'Сбор корма для приюта', orgIndex: 5, location: 'Москва, пункт сбора корма', cityIdx: 0, date: '2026-05-27', type: OpportunityType.Event, description: 'Нужно принимать пакеты с кормом, сортировать их по типам и помогать с погрузкой. Есть вечерняя смена после работы, все инструкции выдаются на месте.', category: 'animals', spotsTotal: 20, spotsFilled: 9, tags: ['животные', 'корм', 'логистика', 'вечером', 'без опыта'], isPast: false },
  { title: 'Выгул собак из приюта', orgIndex: 6, location: 'Москва, парк рядом с демо-приютом', cityIdx: 0, date: '2026-05-30', type: OpportunityType.Event, description: 'Команда приюта ищет помощников для прогулок с собаками по безопасному маршруту. Перед выходом будет инструктаж по поводкам, поведению и правилам общения.', category: 'animals', spotsTotal: 16, spotsFilled: 8, tags: ['животные', 'собаки', 'выгул', 'выходные'], isPast: false },
  { title: 'Фотосъёмка животных для пристройства', orgIndex: 5, location: 'Москва, демо-приют Северный', cityIdx: 0, date: '2026-06-06', type: OpportunityType.Event, description: 'Нужны аккуратные фотографии собак и кошек для карточек пристройства. Можно помогать с камерой, светом, описаниями животных или ассистировать фотографу.', category: 'animals', spotsTotal: 10, spotsFilled: 4, tags: ['животные', 'фото', 'пристройство', 'выходные'], isPast: false },
  { title: 'День открытых дверей приюта', orgIndex: 6, location: 'Москва, демо-приют Южный', cityIdx: 0, date: '2026-06-07', type: OpportunityType.Event, description: 'Волонтёры встречают гостей, помогают с маршрутом по приюту и отвечают на базовые вопросы по правилам знакомства с животными. Есть роли для новичков и опытных помощников.', category: 'animals', spotsTotal: 22, spotsFilled: 11, tags: ['животные', 'приют', 'событие', 'выходные', 'без опыта'], isPast: false },
  { title: 'Помощь ветеринарному пункту', orgIndex: 6, location: 'Москва, демо-ветпункт при приюте', cityIdx: 0, date: '2026-06-10', type: OpportunityType.Event, description: 'Нужна помощь с регистрацией животных, подготовкой расходников и спокойной навигацией посетителей. Медицинский опыт не нужен, клинические задачи выполняют специалисты.', category: 'animals', spotsTotal: 8, spotsFilled: 3, tags: ['животные', 'ветеринария', 'регистрация', 'вечером'], isPast: false },
  { title: 'Транспортировка кормов и лежанок', orgIndex: 5, location: 'Москва, демо-склад приюта', cityIdx: 0, date: '2026-06-13', type: OpportunityType.Event, description: 'Команда собирает и развозит корм, лежанки и переноски между складом и приютами. Нужны помощники на сортировку, погрузку и маршрутные листы.', category: 'animals', spotsTotal: 14, spotsFilled: 6, tags: ['животные', 'логистика', 'склад', 'выходные'], isPast: false },
  { title: 'Сбор корма для приюта в Казани', orgIndex: 4, location: 'Казань, демо-пункт сбора корма', cityIdx: 2, date: '2026-06-14', type: OpportunityType.Event, description: 'Приюту нужны волонтёры на приём, сортировку и упаковку корма. Подойдёт тем, кто хочет помочь животным в Казани без специального опыта.', category: 'animals', spotsTotal: 18, spotsFilled: 7, tags: ['животные', 'Казань', 'корм', 'без опыта', 'выходные'], isPast: false },
  { title: 'Стерилизация бездомных кошек: помощь координатору', orgIndex: 4, location: 'Казань, демо-ветклиника партнёр', cityIdx: 2, date: '2026-06-21', type: OpportunityType.Event, description: 'Нужна немедицинская помощь с расписанием, переносками и навигацией владельцев животных. Все действия проходят под контролем специалистов.', category: 'animals', spotsTotal: 10, spotsFilled: 5, tags: ['животные', 'кошки', 'Казань', 'ветеринария'], isPast: false },
  { title: 'Субботник в парке', orgIndex: 7, location: 'Москва, парк Яуза', cityIdx: 0, date: '2026-06-20', type: OpportunityType.Event, description: 'Классический субботник на выходных: сбор мусора, сортировка вторсырья и лёгкие работы на клумбах. Инвентарь выдаём, опыт не требуется.', category: 'ecology', spotsTotal: 50, spotsFilled: 18, tags: ['экология', 'субботник', 'парк', 'выходные', 'без опыта'], isPast: false },
  { title: 'Раздельный сбор отходов', orgIndex: 7, location: 'Москва, демо-экоцентр', cityIdx: 0, date: '2026-06-24', type: OpportunityType.Event, description: 'Волонтёры помогают жителям сортировать пластик, бумагу и металл, объясняют правила маркировки и ведут простой учёт мешков. Есть вечерние смены.', category: 'ecology', spotsTotal: 24, spotsFilled: 9, tags: ['экология', 'раздельный сбор', 'вечером', 'без опыта'], isPast: false },
  { title: 'Учёт деревьев в районе', orgIndex: 7, location: 'Москва, районный парк Фили', cityIdx: 0, date: '2026-06-27', type: OpportunityType.Event, description: 'Нужно вместе с экологом отметить деревья на карте, сфотографировать сухие ветви и собрать данные для районной инициативы. Работа спокойная и подходит новичкам.', category: 'ecology', spotsTotal: 20, spotsFilled: 8, tags: ['экология', 'деревья', 'карта', 'выходные'], isPast: false },
  { title: 'Эко-квест для школьников', orgIndex: 7, location: 'Москва, школьный двор', cityIdx: 0, date: '2026-07-04', type: OpportunityType.Event, description: 'Волонтёры проводят станции про сортировку, воду и городскую природу. Сценарий и материалы готовы, нужны ведущие, помощники на регистрации и фотограф.', category: 'ecology', spotsTotal: 18, spotsFilled: 10, tags: ['экология', 'дети', 'квест', 'выходные'], isPast: false },
  { title: 'Очистка берега реки', orgIndex: 7, location: 'Москва, берег Яузы', cityIdx: 0, date: '2026-07-11', type: OpportunityType.Event, description: 'Команды собирают пластик и стекло на береговой линии, сортируют отходы и отмечают проблемные точки. Организаторы выдают перчатки, мешки и воду.', category: 'ecology', spotsTotal: 42, spotsFilled: 17, tags: ['экология', 'берег', 'пластик', 'выходные'], isPast: false },
  { title: 'Зелёный двор: посадка растений', orgIndex: 7, location: 'Москва, демо-двор в районе Сокол', cityIdx: 0, date: '2026-07-12', type: OpportunityType.Event, description: 'Жители вместе с волонтёрами высаживают многолетники, подписывают клумбы и собирают план ухода на лето. Подойдёт для первого волонтёрского опыта.', category: 'ecology', spotsTotal: 28, spotsFilled: 12, tags: ['экология', 'растения', 'двор', 'выходные', 'без опыта'], isPast: false },
  { title: 'Наставничество подростков', orgIndex: 9, location: 'Москва, центр Наставники будущего', cityIdx: 0, date: '2026-06-18', type: OpportunityType.LongTerm, description: 'Подросткам нужны взрослые наставники для обсуждения учёбы, проектов и первых карьерных шагов. Формат долгосрочный, куратор помогает с планом встреч.', category: 'children', spotsTotal: 12, spotsFilled: 5, tags: ['дети', 'подростки', 'наставничество', 'вечером'], isPast: false },
  { title: 'Карьерные встречи для школьников', orgIndex: 9, location: 'Москва, демо-школа проектов', cityIdx: 0, date: '2026-06-25', type: OpportunityType.Event, description: 'Школьники знакомятся с профессиями через короткие встречи с волонтёрами. Нужны модераторы групп, помощники на регистрации и люди, готовые рассказать о своём пути.', category: 'children', spotsTotal: 20, spotsFilled: 8, tags: ['дети', 'школьники', 'профориентация', 'вечером'], isPast: false },
  { title: 'Кружок чтения для детей', orgIndex: 9, location: 'Москва, семейный центр', cityIdx: 0, date: '2026-07-05', type: OpportunityType.LongTerm, description: 'Раз в неделю волонтёры читают с детьми, обсуждают истории и помогают с творческими заданиями. Организатор выдаёт подборку книг и сценарий занятия.', category: 'children', spotsTotal: 10, spotsFilled: 4, tags: ['дети', 'чтение', 'образование', 'выходные'], isPast: false },
  { title: 'Помощь на детском празднике', orgIndex: 9, location: 'Москва, демо-семейный центр', cityIdx: 0, date: '2026-07-18', type: OpportunityType.Event, description: 'Нужны помощники на мастер-классах, регистрации и тихой зоне для детей. Роли простые, перед стартом будет короткий инструктаж.', category: 'children', spotsTotal: 24, spotsFilled: 9, tags: ['дети', 'праздник', 'событие', 'выходные', 'без опыта'], isPast: false },
  { title: 'Творческая мастерская для детей', orgIndex: 9, location: 'Москва, творческая студия', cityIdx: 0, date: '2026-07-25', type: OpportunityType.Event, description: 'Волонтёры помогают детям сделать открытки и небольшие проекты для благотворительной ярмарки. Материалы готовы, нужны терпение и внимательность.', category: 'children', spotsTotal: 14, spotsFilled: 6, tags: ['дети', 'творчество', 'мастерская', 'выходные'], isPast: false },
  { title: 'Помощь пожилым с доставкой продуктов', orgIndex: 13, location: 'Москва, районный штаб Серебряный век', cityIdx: 0, date: '2026-06-19', type: OpportunityType.LongTerm, description: 'Волонтёры получают короткие маршруты и помогают пожилым людям с доставкой продуктов. Координатор заранее подтверждает список и остаётся на связи.', category: 'elderly', spotsTotal: 18, spotsFilled: 7, tags: ['пожилые', 'пенсионеры', 'доставка', 'вечером'], isPast: false },
  { title: 'Звонки поддержки одиноким пожилым', orgIndex: 13, location: 'Удаленно, команда Москва', cityIdx: 0, date: '2026-06-23', type: OpportunityType.Remote, description: 'Нужно звонить подопечным по согласованному списку, узнавать о самочувствии и передавать координатору важные сигналы. Формат подходит для вечернего онлайн-волонтёрства.', category: 'elderly', spotsTotal: 30, spotsFilled: 14, tags: ['пожилые', 'пенсионеры', 'звонки', 'онлайн', 'вечером'], isPast: false },
  { title: 'Сопровождение в поликлинику', orgIndex: 13, location: 'Москва, районная поликлиника', cityIdx: 0, date: '2026-06-30', type: OpportunityType.LongTerm, description: 'Пожилым людям нужна помощь с дорогой, записью на стойке и обратным маршрутом домой. Координатор заранее передаёт маршрут и контакт дежурного.', category: 'elderly', spotsTotal: 12, spotsFilled: 5, tags: ['пожилые', 'пенсионеры', 'поликлиника', 'сопровождение'], isPast: false },
  { title: 'Цифровая грамотность для пожилых', orgIndex: 13, location: 'Москва, библиотека района', cityIdx: 0, date: '2026-07-02', type: OpportunityType.Event, description: 'Волонтёры помогают старшим жителям разобраться с видеозвонками, записью к врачу и безопасностью в интернете. Есть готовая памятка и роли для новичков.', category: 'elderly', spotsTotal: 16, spotsFilled: 8, tags: ['пожилые', 'пенсионеры', 'цифровая грамотность', 'без опыта'], isPast: false },
  { title: 'Прогулки с пожилыми в парке', orgIndex: 13, location: 'Москва, парк Красная Пресня', cityIdx: 0, date: '2026-07-19', type: OpportunityType.Event, description: 'Нужны волонтёры для спокойных прогулок и общения со старшими подопечными. Маршрут короткий, координатор будет рядом на протяжении смены.', category: 'elderly', spotsTotal: 10, spotsFilled: 4, tags: ['пожилые', 'пенсионеры', 'прогулки', 'выходные'], isPast: false },
  { title: 'Помощь с бытовыми вопросами для пенсионеров', orgIndex: 13, location: 'Москва, районный штаб помощи', cityIdx: 0, date: '2026-07-23', type: OpportunityType.LongTerm, description: 'Проект собирает небольшие бытовые задачи: разобрать доставку, помочь заполнить заявление, настроить телефон. Координатор подбирает задачу по опыту волонтёра.', category: 'elderly', spotsTotal: 15, spotsFilled: 6, tags: ['пожилые', 'пенсионеры', 'бытовая помощь', 'вечером'], isPast: false },
  { title: 'Информационная стойка в поликлинике', orgIndex: 0, location: 'Москва, демо-поликлиника', cityIdx: 0, date: '2026-06-26', type: OpportunityType.Event, description: 'Нужны волонтёры на информационную стойку: подсказать этаж, помочь с терминалом и направить пациента к регистратуре. Перед сменой будет инструктаж.', category: 'medicine', spotsTotal: 16, spotsFilled: 7, tags: ['медицина', 'поликлиника', 'пациенты', 'без опыта'], isPast: false },
  { title: 'Помощь на донорской акции', orgIndex: 0, location: 'Москва, демо-донорский пункт', cityIdx: 0, date: '2026-06-28', type: OpportunityType.Event, description: 'Волонтёры помогают с регистрацией доноров, навигацией и зоной отдыха. Нужны спокойствие, внимательность и готовность следовать медицинским правилам.', category: 'health', spotsTotal: 22, spotsFilled: 11, tags: ['здоровье', 'донорство', 'медицина', 'выходные'], isPast: false },
  { title: 'Поддержка благотворительного забега', orgIndex: 11, location: 'Москва, ВДНХ', cityIdx: 0, date: '2026-07-26', type: OpportunityType.Event, description: 'Команде забега нужны люди на регистрации, пунктах воды и навигации участников. Есть короткие роли для новичков и смены для опытных координаторов.', category: 'health', spotsTotal: 36, spotsFilled: 19, tags: ['здоровье', 'забег', 'спорт', 'выходные', 'без опыта'], isPast: false },
  { title: 'Волонтёры для школы здоровья', orgIndex: 0, location: 'Москва, демо-лекторий здоровья', cityIdx: 0, date: '2026-07-29', type: OpportunityType.Event, description: 'Нужна помощь на лекциях о профилактике: регистрация участников, выдача материалов и сбор обратной связи. Вечерняя смена удобна после работы или учёбы.', category: 'health', spotsTotal: 18, spotsFilled: 8, tags: ['здоровье', 'лекция', 'профилактика', 'вечером'], isPast: false },
  { title: 'Перевод материалов для фонда', orgIndex: 17, location: 'Удаленно, команда Москва', cityIdx: 0, date: '2026-06-17', type: OpportunityType.Remote, description: 'Фонду нужно перевести короткие инструкции и письма для партнёров. Задачи разбиты на небольшие документы, можно помогать вечером из дома.', category: 'online', spotsTotal: 10, spotsFilled: 4, tags: ['онлайн', 'удаленно', 'перевод', 'вечером'], isPast: false },
  { title: 'Дизайн афиш для благотворительных событий', orgIndex: 17, location: 'Удаленно, команда Санкт-Петербург', cityIdx: 1, date: '2026-06-22', type: OpportunityType.Remote, description: 'Нужны аккуратные афиши для социальных и культурных событий. Организатор даст шаблон, тексты и дедлайн, работа полностью удалённая.', category: 'online', spotsTotal: 8, spotsFilled: 3, tags: ['онлайн', 'дизайн', 'афиши', 'удаленно'], isPast: false },
  { title: 'Помощь с текстами для НКО', orgIndex: 17, location: 'Удаленно, команда Казань', cityIdx: 2, date: '2026-06-29', type: OpportunityType.Remote, description: 'Команде нужны короткие описания проектов, письма благодарности и тексты для соцсетей. Можно брать задачи по одному тексту и сдавать вечером.', category: 'online', spotsTotal: 12, spotsFilled: 5, tags: ['онлайн', 'тексты', 'НКО', 'вечером'], isPast: false },
  { title: 'Онлайн-уроки английского для подростков', orgIndex: 17, location: 'Удаленно, команда Новосибирск', cityIdx: 4, date: '2026-07-01', type: OpportunityType.Remote, description: 'Подросткам нужны короткие разговорные занятия и помощь с домашними заданиями. Куратор выдаёт темы уроков и остаётся в чате группы.', category: 'online', spotsTotal: 14, spotsFilled: 6, tags: ['онлайн', 'английский', 'дети', 'образование'], isPast: false },
  { title: 'Проверка домашних заданий', orgIndex: 17, location: 'Удаленно, команда Екатеринбург', cityIdx: 3, date: '2026-07-08', type: OpportunityType.Remote, description: 'Нужны волонтёры, которые смогут проверять задания по математике и давать доброжелательные комментарии. Формат асинхронный, подходит для вечера.', category: 'online', spotsTotal: 18, spotsFilled: 9, tags: ['онлайн', 'математика', 'проверка заданий', 'вечером'], isPast: false },
  { title: 'Создание презентаций для просветительских лекций', orgIndex: 17, location: 'Удаленно, команда Москва', cityIdx: 0, date: '2026-07-15', type: OpportunityType.Remote, description: 'Нужно собрать презентации по готовым тезисам: структура, простая визуализация и вычитка. Подойдёт тем, кто уверенно работает с PowerPoint или аналогами.', category: 'online', spotsTotal: 7, spotsFilled: 2, tags: ['онлайн', 'презентации', 'дизайн', 'удаленно'], isPast: false },
  { title: 'Менторство для начинающих волонтёров', orgIndex: 17, location: 'Удаленно, команда Москва', cityIdx: 0, date: '2026-07-20', type: OpportunityType.Remote, description: 'Опытные участники помогают новичкам выбрать первый проект, объясняют правила заявок и поддерживают в первые две недели. Формат - короткие онлайн-созвоны.', category: 'online', spotsTotal: 9, spotsFilled: 4, tags: ['онлайн', 'менторство', 'новички', 'без опыта'], isPast: false },
];

const REQUIRED_DEMO_OPPORTUNITIES = withOpportunityIds(REQUIRED_DEMO_OPPORTUNITY_DATA, 41);

function buildMatrixOpportunities(startNumber: number, baseOpportunities: OppSeed[]): OppSeed[] {
  const generated: OppSeed[] = [];
  let nextNumber = startNumber;
  const countFor = (cityIdx: number, category: string) =>
    [...baseOpportunities, ...generated].filter((opp) =>
      isPublicActiveSeedOpportunity(opp) &&
      opp.cityIdx === cityIdx &&
      opp.category === category &&
      (opp.location ?? '').includes(CITY_NAMES[cityIdx]),
    ).length;

  for (let cityIdx = 0; cityIdx < CITY_NAMES.length; cityIdx++) {
    for (const category of MATRIX_CATEGORIES) {
      const target = categoryTarget(cityIdx, category);
      while (countFor(cityIdx, category) < target) {
        const variant = countFor(cityIdx, category) + 1;
        const seed = cityIdx * 50 + MATRIX_CATEGORIES.indexOf(category) * 5 + variant;
        const weekend = (seed + variant) % 2 === 0;
        const evening = (seed + variant) % 3 === 0;
        const noExperience = (seed + variant) % 4 === 0 || category === 'animals' || category === 'ecology';
        const tags = [
          ...(CATEGORY_TAGS[category] ?? [category]),
          CITY_NAMES[cityIdx],
          ...(weekend ? ['выходные'] : []),
          ...(evening ? ['вечером'] : []),
          ...(noExperience ? ['без опыта', 'новичкам'] : []),
        ];
        const title = `${CATEGORY_TITLE_PREFIX[category] ?? 'Доброе дело'}: ${CITY_NAMES[cityIdx]} #${variant}`;
        generated.push({
          id: `seed-opp-${String(nextNumber).padStart(3, '0')}`,
          title,
          orgIndex: orgIndexForCategory(category, cityIdx),
          location: cityLocation(cityIdx, category, variant),
          cityIdx,
          date: futureDate(seed, weekend),
          type: category === 'online' ? OpportunityType.Remote : variant % 5 === 0 ? OpportunityType.LongTerm : OpportunityType.Event,
          description: `${title}. Волонтёры помогают команде проекта с понятными задачами, координатор заранее присылает план смены и остаётся на связи. ${weekend ? 'Смена проходит на выходных.' : 'Есть будняя смена.'} ${evening ? 'Можно выбрать вечерний слот.' : ''} ${noExperience ? 'Опыт не требуется, новичкам дадут короткий инструктаж.' : 'Подойдёт тем, кто уже участвовал в похожих проектах.'}`,
          category,
          spotsTotal: 8 + ((seed + variant) % 28),
          spotsFilled: 2 + ((seed + variant) % 10),
          tags,
          isPast: false,
        });
        nextNumber++;
      }
    }
  }

  return generated;
}

const MATRIX_DEMO_OPPORTUNITIES = buildMatrixOpportunities(41 + REQUIRED_DEMO_OPPORTUNITIES.length, [
  ...CORE_OPPORTUNITIES,
  ...ENRICHED_OPPORTUNITIES,
  ...REQUIRED_DEMO_OPPORTUNITIES,
]);

const DEMO_STATE_OPPORTUNITIES = withOpportunityIds(
  [
    { title: 'Черновик: ночная смена склада', orgIndex: 15, location: 'Екатеринбург, демо-склад', cityIdx: 3, date: '2026-08-05', type: OpportunityType.Event, description: 'Черновик для organizer/admin demo. Описание специально неполное, чтобы показать работу с draft state.', category: 'social', spotsTotal: 12, tags: ['черновик', 'склад'], isPast: false, state: 'draft' },
    { title: 'Скрытая возможность: требуется проверка описания', orgIndex: 2, location: 'Санкт-Петербург, демо-площадка', cityIdx: 1, date: '2026-08-07', type: OpportunityType.Event, description: 'Учебная скрытая запись для демонстрации модерации и админского списка.', category: 'events', spotsTotal: 20, tags: ['модерация', 'скрыто'], isPast: false, state: 'hidden', hiddenReason: 'Учебный moderation demo: описание ожидает проверки.' },
    { title: 'Закрытый набор: команда уже укомплектована', orgIndex: 7, location: 'Москва, демо-экоцентр', cityIdx: 0, date: '2026-08-09', type: OpportunityType.Event, description: 'Закрытая демо-возможность для проверки фильтрации и organizer flows.', category: 'ecology', spotsTotal: 16, spotsFilled: 16, tags: ['закрыто', 'экология'], isPast: false, state: 'closed' },
    { title: 'Архив: весенняя акция помощи семьям', orgIndex: 15, location: 'Екатеринбург, демо-центр помощи', cityIdx: 3, date: '2026-04-12', type: OpportunityType.Event, description: 'Архивная демо-возможность для проверки админского каталога.', category: 'social', spotsTotal: 18, spotsFilled: 18, tags: ['архив', 'семьи'], isPast: false, state: 'archived' },
    { title: 'Черновик: онлайн-курс для наставников', orgIndex: 17, location: 'Удаленно, команда Москва', cityIdx: 0, date: '2026-08-12', type: OpportunityType.Remote, description: 'Черновик онлайн-проекта, который виден организатору и администраторам.', category: 'online', spotsTotal: 10, tags: ['черновик', 'онлайн'], isPast: false, state: 'draft' },
  ],
  41 + REQUIRED_DEMO_OPPORTUNITIES.length + MATRIX_DEMO_OPPORTUNITIES.length,
);

const OPPORTUNITIES: OppSeed[] = [
  ...CORE_OPPORTUNITIES,
  ...ENRICHED_OPPORTUNITIES,
  ...REQUIRED_DEMO_OPPORTUNITIES,
  ...MATRIX_DEMO_OPPORTUNITIES,
  ...DEMO_STATE_OPPORTUNITIES,
];

async function cleanupPreviousSeedDemo(): Promise<void> {
  const opps = await prisma.opportunity.findMany({
    where: { OR: [{ id: { startsWith: 'seed-opp' } }, { organizationId: { startsWith: 'seed-org' } }] },
    select: { id: true },
  });
  const oppIds = opps.map((o) => o.id);

  await prisma.moderationReportHistoryEntry.deleteMany({ where: { reportId: { startsWith: 'seed-report' } } });
  await prisma.moderationReport.deleteMany({ where: { id: { startsWith: 'seed-report' } } });
  await prisma.certificate.deleteMany({ where: { id: { startsWith: 'seed-cert' } } });
  await prisma.orgVerificationRequest.deleteMany({
    where: {
      OR: [
        { organizationId: { startsWith: 'seed-org' } },
        { orgUser: { email: { in: SEED_ORGANIZERS.map((organizer) => organizer.email) } } },
      ],
    },
  });
  await prisma.orgQuickReply.deleteMany({ where: { organizationId: { startsWith: 'seed-org' } } });

  if (oppIds.length === 0) {
    const seedEmails = SEED_VOLUNTEERS.map((v) => v.email);
    await prisma.userBadge.deleteMany({
      where: { user: { email: { in: seedEmails } } },
    });
    return;
  }

  await prisma.review.deleteMany({ where: { opportunityId: { in: oppIds } } });
  await prisma.hourEntry.deleteMany({ where: { opportunityId: { in: oppIds } } });
  await prisma.groupApplication.deleteMany({ where: { opportunityId: { in: oppIds } } });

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

function demoImageUrl(opportunity: OppSeed): string {
  const themes: Record<string, { bg: string; fg: string; text: string }> = {
    animals: { bg: 'FDE68A', fg: '78350F', text: 'Volunex Animals' },
    ecology: { bg: 'BBF7D0', fg: '14532D', text: 'Volunex Ecology' },
    children: { bg: 'BFDBFE', fg: '1E3A8A', text: 'Volunex Children' },
    elderly: { bg: 'FBCFE8', fg: '831843', text: 'Volunex Elderly' },
    health: { bg: 'FECACA', fg: '7F1D1D', text: 'Volunex Health' },
    medicine: { bg: 'DDD6FE', fg: '4C1D95', text: 'Volunex Medicine' },
    education: { bg: 'C7D2FE', fg: '312E81', text: 'Volunex Education' },
    culture: { bg: 'FED7AA', fg: '7C2D12', text: 'Volunex Culture' },
    sport: { bg: 'BAE6FD', fg: '0C4A6E', text: 'Volunex Sport' },
    social: { bg: 'E5E7EB', fg: '111827', text: 'Volunex Social' },
    events: { bg: 'FDE2E2', fg: '7F1D1D', text: 'Volunex Events' },
    online: { bg: 'DBEAFE', fg: '1E40AF', text: 'Volunex Online' },
  };
  const theme = themes[opportunity.category] ?? { bg: 'E7E5E4', fg: '292524', text: 'Volunex Demo' };
  return `https://placehold.co/800x500/${theme.bg}/${theme.fg}?text=${encodeURIComponent(theme.text)}`;
}

function opportunityStateFlags(opportunity: OppSeed): {
  isDraft: boolean;
  isClosed: boolean;
  closedAt: Date | null;
  isArchived: boolean;
  archivedAt: Date | null;
  isHidden: boolean;
  hiddenReason: string | null;
  hiddenAt: Date | null;
} {
  const stateAt = new Date(`${opportunity.date}T12:00:00Z`);
  const isDraft = opportunity.state === 'draft';
  const isHidden = opportunity.state === 'hidden';
  const isClosed = opportunity.isPast || opportunity.state === 'closed' || opportunity.state === 'archived';
  const isArchived = opportunity.isPast || opportunity.state === 'archived';
  return {
    isDraft,
    isClosed,
    closedAt: isClosed ? stateAt : null,
    isArchived,
    archivedAt: isArchived ? stateAt : null,
    isHidden,
    hiddenReason: isHidden ? opportunity.hiddenReason ?? 'Учебная скрытая demo opportunity.' : null,
    hiddenAt: isHidden ? stateAt : null,
  };
}

function completedOppIndicesForVolunteer(volIndex: number, targetHours: number): number[] {
  if (targetHours <= 0) return [];
  const configured = COMPLETED_OPP_INDICES_BY_VOL[volIndex];
  if (configured) return configured;
  if (volIndex >= BASE_SEED_VOLUNTEERS.length + 20) return [];
  if (volIndex >= BASE_SEED_VOLUNTEERS.length) return [(volIndex * 2) % 10];
  const count = targetHours >= 30 ? 4 : targetHours >= 12 ? 3 : 1;
  const indices = Array.from({ length: count }, (_, index) => (volIndex + index * 3) % 10);
  return Array.from(new Set(indices));
}

function volunteerPreferredCategories(seed: VolunteerSeed): string[] {
  const text = `${seed.city} ${seed.skills.join(' ')}`.toLocaleLowerCase('ru-RU');
  const categories: string[] = [];
  if (/живот|собак|кош|приют|корм/u.test(text)) categories.push('animals');
  if (/эко|природ|дерев|раздель|сад/u.test(text)) categories.push('ecology');
  if (/дет|подрост|школь|педагог|математ|англий|настав/u.test(text)) categories.push('children', 'education');
  if (/пожил|пенсион|звон|сопровожд|эмпат/u.test(text)) categories.push('elderly', 'social');
  if (/мед|здоров|донор|пациент|полик/u.test(text)) categories.push('health', 'medicine');
  if (/культур|музей|архив|театр|текст/u.test(text)) categories.push('culture');
  if (/спорт|забег|турнир/u.test(text)) categories.push('sport');
  if (/социаль|семь|склад|логист|достав/u.test(text)) categories.push('social');
  if (/онлайн|дизайн|презентац|перевод|удален|удалён/u.test(text)) categories.push('online');
  if (categories.length === 0) categories.push('events', 'social');
  return Array.from(new Set(categories));
}

function rankedOpportunitiesForVolunteer(seed: VolunteerSeed, opportunities: OppSeed[]): OppSeed[] {
  const preferred = new Set(volunteerPreferredCategories(seed));
  return [...opportunities].sort((a, b) => {
    const score = (opp: OppSeed) => {
      const cityScore = (opp.location ?? '').includes(seed.city) ? 8 : 0;
      const categoryScore = preferred.has(opp.category) ? 20 : 0;
      const onlineScore = preferred.has('online') && opp.type === OpportunityType.Remote ? 10 : 0;
      const beginnerScore = seed.skills.some((skill) => skill.includes('без опыта')) && opp.tags.includes('без опыта') ? 5 : 0;
      return categoryScore + cityScore + onlineScore + beginnerScore;
    };
    return score(b) - score(a) || a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
  });
}

async function seedOrganizationWorkflows(
  organizerUsersByEmail: Map<string, { id: string; email: string }>,
  moderatorId: string | null,
): Promise<void> {
  const now = new Date('2026-05-06T09:00:00Z');
  for (let index = 0; index < ORGANIZATIONS.length; index++) {
    const org = ORGANIZATIONS[index];
    const owner = organizerUsersByEmail.get(org.ownerEmail);
    if (!owner) continue;

    await prisma.orgQuickReply.upsert({
      where: { id: `seed-quick-reply-${String(index + 1).padStart(3, '0')}-prepare` },
      create: {
        id: `seed-quick-reply-${String(index + 1).padStart(3, '0')}-prepare`,
        organizationId: org.id,
        title: 'Что взять с собой',
        text: 'Здравствуйте! Возьмите удобную одежду, воду и документ для регистрации. Остальное выдадим на месте.',
        createdByUserId: owner.id,
        createdAt: now,
      },
      update: {
        title: 'Что взять с собой',
        text: 'Здравствуйте! Возьмите удобную одежду, воду и документ для регистрации. Остальное выдадим на месте.',
        createdByUserId: owner.id,
      },
    });

    await prisma.orgQuickReply.upsert({
      where: { id: `seed-quick-reply-${String(index + 1).padStart(3, '0')}-thanks` },
      create: {
        id: `seed-quick-reply-${String(index + 1).padStart(3, '0')}-thanks`,
        organizationId: org.id,
        title: 'Спасибо за отклик',
        text: 'Спасибо за заявку! Мы проверим расписание и вернёмся с подтверждением в ближайшее время.',
        createdByUserId: owner.id,
        createdAt: now,
      },
      update: {
        title: 'Спасибо за отклик',
        text: 'Спасибо за заявку! Мы проверим расписание и вернёмся с подтверждением в ближайшее время.',
        createdByUserId: owner.id,
      },
    });

    if (index % 4 === 0) {
      const status = index % 8 === 0 ? OrgVerificationStatus.IN_REVIEW : OrgVerificationStatus.APPROVED;
      await prisma.orgVerificationRequest.upsert({
        where: { id: `seed-org-verification-${String(index + 1).padStart(3, '0')}` },
        create: {
          id: `seed-org-verification-${String(index + 1).padStart(3, '0')}`,
          orgUserId: owner.id,
          organizationId: org.id,
          orgName: org.name,
          website: `https://${org.id.replace('seed-org-', '')}.example.local`,
          inn: `000000${String(index + 1).padStart(4, '0')}`,
          contactName: owner.email,
          contactEmail: org.contactEmail,
          contactPhone: org.contactPhone ?? null,
          status,
          submittedAt: now,
          updatedAt: now,
          reviewerNote: status === OrgVerificationStatus.APPROVED ? 'Учебная demo-проверка подтверждена.' : 'Ожидает проверки модератором.',
        },
        update: {
          orgUserId: owner.id,
          organizationId: org.id,
          orgName: org.name,
          contactEmail: org.contactEmail,
          contactPhone: org.contactPhone ?? null,
          status,
          updatedAt: now,
          reviewerNote: status === OrgVerificationStatus.APPROVED ? 'Учебная demo-проверка подтверждена.' : 'Ожидает проверки модератором.',
        },
      });
    }
  }
  console.log(`Seeded quick replies and verification requests${moderatorId ? '' : ' (no moderator assignment)'}`);
}

async function seedExpandedApplications(volunteerUsers: { id: string; email: string }[]): Promise<void> {
  const activeOpportunities = OPPORTUNITIES.filter(isPublicActiveSeedOpportunity);
  const opportunityIds = OPPORTUNITIES.map((opportunity) => opportunity.id);
  const existingApplications = await prisma.application.findMany({
    where: { opportunityId: { in: opportunityIds } },
    select: { opportunityId: true, volunteerId: true },
  });
  const existingPairs = new Set(existingApplications.map((app) => `${app.opportunityId}:${app.volunteerId}`));
  let createdPairs = existingPairs.size;
  let sequence = 1;
  const targetApplications = 1200;

  for (let vi = 0; vi < volunteerUsers.length && createdPairs < targetApplications; vi++) {
    const volunteer = volunteerUsers[vi];
    const seed = SEED_VOLUNTEERS[vi];
    const desired = vi >= volunteerUsers.length - 8 ? vi % 3 : vi < 28 ? 24 + (vi % 7) : 10 + (vi % 8);
    const ranked = rankedOpportunitiesForVolunteer(seed, activeOpportunities);
    let addedForVolunteer = 0;

    for (const opportunity of ranked) {
      if (createdPairs >= targetApplications || addedForVolunteer >= desired) break;
      const pairKey = `${opportunity.id}:${volunteer.id}`;
      if (existingPairs.has(pairKey)) continue;

      const mod = (vi + addedForVolunteer + sequence) % 20;
      const status =
        mod < 6
          ? ApplicationStatus.APPROVED
          : mod < 12
            ? ApplicationStatus.PENDING
            : mod < 15
              ? ApplicationStatus.REJECTED
              : mod < 18
                ? ApplicationStatus.WAITLISTED
                : ApplicationStatus.COMPLETED;
      const appliedDate = new Date(Date.UTC(2026, 3 + (sequence % 3), 1 + (sequence % 24), 10, 0, 0));
      await prisma.application.upsert({
        where: { opportunityId_volunteerId: { opportunityId: opportunity.id, volunteerId: volunteer.id } },
        create: {
          id: `seed-app-extra-${String(sequence).padStart(4, '0')}`,
          opportunityId: opportunity.id,
          volunteerId: volunteer.id,
          status,
          appliedDate,
          method: sequence % 2 === 0 ? 'ONE_CLICK' : 'FORM',
          waitlistPosition: status === ApplicationStatus.WAITLISTED ? (sequence % 5) + 1 : null,
          completedAt: status === ApplicationStatus.COMPLETED ? new Date(`${opportunity.date}T15:00:00Z`) : null,
          formPayload: {
            motivation: `Демо-отклик: интересы ${seed.skills.slice(0, 2).join(', ')}.`,
            availability: opportunity.tags.includes('вечером') ? 'Могу вечером' : opportunity.tags.includes('выходные') ? 'Могу на выходных' : 'Гибкий график',
          },
          createdAt: appliedDate,
        },
        update: {
          status,
          method: sequence % 2 === 0 ? 'ONE_CLICK' : 'FORM',
          waitlistPosition: status === ApplicationStatus.WAITLISTED ? (sequence % 5) + 1 : null,
          completedAt: status === ApplicationStatus.COMPLETED ? new Date(`${opportunity.date}T15:00:00Z`) : null,
        },
      });

      existingPairs.add(pairKey);
      createdPairs++;
      addedForVolunteer++;
      sequence++;
    }
  }

  console.log(`Expanded demo applications to ${createdPairs} seed-linked records`);
}

function reviewTone(index: number): { sentiment: 'positive' | 'neutral' | 'negative'; rating: number; score: number; text: string } {
  const positives = [
    'Организация была отличная, задачи объяснили заранее, команда помогала.',
    'Очень тёплая атмосфера, хочется участвовать снова.',
    'Понравилось, что координатор был на связи и всё объяснил.',
    'Смена прошла спокойно: понятные роли, дружелюбные участники и хороший результат.',
  ];
  const mixed = [
    'Команда была приятная, но начало немного задержалось.',
    'Проект полезный, но не хватило инструкции перед стартом.',
    'В целом хорошо, но было сложно найти место сбора.',
  ];
  const negative = [
    'Было плохо организовано, никто не объяснил задачи.',
    'Информация о времени изменилась слишком поздно.',
    'Не хватило материалов, и часть волонтёров ждала без дела.',
  ];
  const mod = index % 20;
  if (mod < 13) return { sentiment: 'positive', rating: mod % 4 === 0 ? 4 : 5, score: 0.82 + (mod % 5) * 0.02, text: positives[index % positives.length] };
  if (mod < 17) return { sentiment: 'neutral', rating: 3 + (mod % 2), score: 0.47 + (mod % 3) * 0.03, text: mixed[index % mixed.length] };
  return { sentiment: 'negative', rating: mod % 2 === 0 ? 2 : 3, score: 0.18 + (mod % 3) * 0.04, text: negative[index % negative.length] };
}

async function seedExpandedReviews(): Promise<void> {
  const opportunityIds = OPPORTUNITIES.map((opportunity) => opportunity.id);
  const applications = await prisma.application.findMany({
    where: {
      opportunityId: { in: opportunityIds },
      status: { in: [ApplicationStatus.APPROVED, ApplicationStatus.COMPLETED] },
    },
    orderBy: [{ appliedDate: 'asc' }, { id: 'asc' }],
    select: { volunteerId: true, opportunityId: true },
  });
  const existingReviews = await prisma.review.findMany({
    where: { opportunityId: { in: opportunityIds } },
    select: { authorId: true, opportunityId: true },
  });
  const existingPairs = new Set(existingReviews.map((review) => `${review.authorId}:${review.opportunityId}`));
  let sequence = 1;
  const targetReviews = 360;

  for (const app of applications) {
    if (existingPairs.size >= targetReviews) break;
    const pairKey = `${app.volunteerId}:${app.opportunityId}`;
    if (existingPairs.has(pairKey)) continue;
    const tone = reviewTone(sequence);
    await prisma.review.upsert({
      where: { authorId_opportunityId: { authorId: app.volunteerId, opportunityId: app.opportunityId } },
      create: {
        id: `seed-review-extra-${String(sequence).padStart(4, '0')}`,
        authorId: app.volunteerId,
        targetId: app.opportunityId,
        targetType: ReviewTargetType.OPPORTUNITY,
        opportunityId: app.opportunityId,
        rating: tone.rating,
        text: tone.text,
        sentimentLabel: tone.sentiment,
        sentimentScore: tone.score,
        emotions: tone.sentiment === 'positive' ? ['радость', 'благодарность'] : tone.sentiment === 'negative' ? ['разочарование'] : ['спокойствие'],
        aspects: { organization: tone.sentiment, communication: tone.sentiment === 'negative' ? 'negative' : 'neutral' },
        analyzedAt: new Date(),
        createdAt: new Date(Date.UTC(2026, 4, 1 + (sequence % 25), 12, 0, 0)),
        updatedAt: new Date(),
      },
      update: {
        rating: tone.rating,
        text: tone.text,
        sentimentLabel: tone.sentiment,
        sentimentScore: tone.score,
        analyzedAt: new Date(),
      },
    });
    existingPairs.add(pairKey);
    sequence++;
  }
  console.log(`Expanded demo reviews to ${existingPairs.size} seed-linked records`);
}

async function seedAdditionalHoursAndCertificates(volunteerUsers: { id: string; email: string }[]): Promise<void> {
  const opportunityIds = OPPORTUNITIES.map((opportunity) => opportunity.id);
  const existingHourCount = await prisma.hourEntry.count({ where: { opportunityId: { in: opportunityIds } } });
  const applications = await prisma.application.findMany({
    where: {
      opportunityId: { in: opportunityIds },
      status: { in: [ApplicationStatus.APPROVED, ApplicationStatus.COMPLETED] },
    },
    orderBy: [{ appliedDate: 'asc' }, { id: 'asc' }],
    include: { opportunity: true },
    take: Math.max(0, 95 - existingHourCount),
  });

  let sequence = 1;
  for (const app of applications) {
    const status = sequence % 9 === 0 ? HourEntryStatus.REJECTED : sequence % 5 === 0 ? HourEntryStatus.PENDING : HourEntryStatus.VERIFIED;
    await prisma.hourEntry.upsert({
      where: { id: `seed-hour-extra-${String(sequence).padStart(3, '0')}` },
      create: {
        id: `seed-hour-extra-${String(sequence).padStart(3, '0')}`,
        volunteerId: app.volunteerId,
        opportunityId: app.opportunityId,
        opportunityTitle: app.opportunity.title,
        organizerId: app.opportunity.organizerId,
        date: new Date(app.opportunity.date),
        hours: new Prisma.Decimal((2 + (sequence % 4) * 1.5).toFixed(2)),
        note: 'Демо-запись часов для страницы волонтёра.',
        status,
        reviewerNote: status === HourEntryStatus.REJECTED ? 'Учебный пример отклонения: смена не подтверждена.' : null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      update: {
        status,
        reviewerNote: status === HourEntryStatus.REJECTED ? 'Учебный пример отклонения: смена не подтверждена.' : null,
      },
    });
    sequence++;
  }

  const certificatePlans = volunteerUsers.slice(0, 6);
  for (let index = 0; index < certificatePlans.length; index++) {
    const volunteer = certificatePlans[index];
    const hoursTotal = SEED_VOLUNTEERS[index]?.targetHours ?? 12;
    await prisma.certificate.upsert({
      where: { id: `seed-cert-${String(index + 1).padStart(3, '0')}` },
      create: {
        id: `seed-cert-${String(index + 1).padStart(3, '0')}`,
        volunteerId: volunteer.id,
        issuedAt: new Date(Date.UTC(2026, 4, 1 + index, 9, 0, 0)),
        periodLabel: `2026-0${(index % 3) + 3}`,
        hoursTotal: new Prisma.Decimal(hoursTotal),
        signedAt: new Date(Date.UTC(2026, 4, 2 + index, 9, 0, 0)),
        verifiedByUserId: null,
      },
      update: {
        hoursTotal: new Prisma.Decimal(hoursTotal),
        issuedAt: new Date(Date.UTC(2026, 4, 1 + index, 9, 0, 0)),
      },
    });
  }
  console.log('Seeded additional hour entries and certificates');
}

async function seedConversationsAndMessages(
  organizerUsersByEmail: Map<string, { id: string; email: string }>,
): Promise<void> {
  const opportunityIds = OPPORTUNITIES.filter(isPublicActiveSeedOpportunity).map((opportunity) => opportunity.id);
  const applications = await prisma.application.findMany({
    where: { opportunityId: { in: opportunityIds }, status: { in: [ApplicationStatus.PENDING, ApplicationStatus.APPROVED, ApplicationStatus.WAITLISTED] } },
    orderBy: [{ appliedDate: 'desc' }, { id: 'asc' }],
    include: { opportunity: true },
    take: 55,
  });
  const messageTriples = [
    ['Здравствуйте! Подскажите, пожалуйста, что взять с собой на смену?', 'Здравствуйте! Возьмите удобную одежду и воду, остальное выдадим на месте.', 'Спасибо, тогда буду к началу регистрации.'],
    ['Можно участвовать без опыта?', 'Да, перед стартом будет короткий инструктаж и координатор рядом.', 'Отлично, это мой первый проект.'],
    ['Где точное место встречи?', 'Собираемся у стойки регистрации, схема появится в карточке проекта за день до старта.', 'Понял, спасибо за быстрый ответ.'],
    ['Есть ли вечерняя смена?', 'Да, можем поставить вас на слот после работы.', 'Супер, мне подходит вечер.'],
  ];

  for (let index = 0; index < applications.length; index++) {
    const app = applications[index];
    const org = organizationForSeedIndex(OPPORTUNITIES.find((opp) => opp.id === app.opportunityId)?.orgIndex ?? 2);
    const organizerId = organizerUsersByEmail.get(org.ownerEmail)?.id ?? app.opportunity.organizerId;
    const conversation = await prisma.conversation.upsert({
      where: { applicationId: app.id },
      create: {
        id: `seed-conv-${String(index + 1).padStart(3, '0')}`,
        applicationId: app.id,
        volunteerId: app.volunteerId,
        organizerId,
        opportunityId: app.opportunityId,
      },
      update: {
        volunteerId: app.volunteerId,
        organizerId,
        opportunityId: app.opportunityId,
      },
    });

    const texts = messageTriples[index % messageTriples.length];
    const baseTime = Date.UTC(2026, 4, 1 + (index % 20), 9, 0, 0);
    for (let msgIndex = 0; msgIndex < texts.length; msgIndex++) {
      await prisma.message.upsert({
        where: { id: `seed-msg-${String(index + 1).padStart(3, '0')}-${msgIndex + 1}` },
        create: {
          id: `seed-msg-${String(index + 1).padStart(3, '0')}-${msgIndex + 1}`,
          conversationId: conversation.id,
          senderId: msgIndex % 2 === 0 ? app.volunteerId : organizerId,
          text: texts[msgIndex],
          isSystem: false,
          createdAt: new Date(baseTime + msgIndex * 45 * 60 * 1000),
        },
        update: {
          conversationId: conversation.id,
          senderId: msgIndex % 2 === 0 ? app.volunteerId : organizerId,
          text: texts[msgIndex],
          isSystem: false,
          createdAt: new Date(baseTime + msgIndex * 45 * 60 * 1000),
        },
      });
    }

    if (app.status === ApplicationStatus.APPROVED) {
      await prisma.message.upsert({
        where: { id: `seed-msg-${String(index + 1).padStart(3, '0')}-system` },
        create: {
          id: `seed-msg-${String(index + 1).padStart(3, '0')}-system`,
          conversationId: conversation.id,
          senderId: organizerId,
          text: 'Application approved',
          isSystem: true,
          createdAt: new Date(baseTime + 4 * 45 * 60 * 1000),
        },
        update: {
          conversationId: conversation.id,
          senderId: organizerId,
          text: 'Application approved',
          isSystem: true,
          createdAt: new Date(baseTime + 4 * 45 * 60 * 1000),
        },
      });
    }

    if (index < 35) {
      await prisma.orgConversationAssignment.upsert({
        where: { conversationId: conversation.id },
        create: {
          id: `seed-conv-assignment-${String(index + 1).padStart(3, '0')}`,
          organizationId: app.opportunity.organizationId,
          conversationId: conversation.id,
          assignedToUserId: organizerId,
          assignedByUserId: organizerId,
          assignedAt: new Date(baseTime),
          slaDueAt: new Date(baseTime + 24 * 60 * 60 * 1000),
          priority: index % 5 === 0 ? OrgConversationPriority.HIGH : index % 3 === 0 ? OrgConversationPriority.LOW : OrgConversationPriority.NORMAL,
        },
        update: {
          assignedToUserId: organizerId,
          slaDueAt: new Date(baseTime + 24 * 60 * 60 * 1000),
          priority: index % 5 === 0 ? OrgConversationPriority.HIGH : index % 3 === 0 ? OrgConversationPriority.LOW : OrgConversationPriority.NORMAL,
        },
      });
      await prisma.orgConversationMeta.upsert({
        where: { conversationId: conversation.id },
        create: {
          id: `seed-conv-meta-${String(index + 1).padStart(3, '0')}`,
          organizationId: app.opportunity.organizationId,
          conversationId: conversation.id,
          state: index % 4 === 0 ? OrgConversationState.NEEDS_REVIEW : index % 4 === 1 ? OrgConversationState.WAITING_VOLUNTEER : OrgConversationState.OPEN,
          internalNote: index % 4 === 0 ? 'Учебная пометка: проверить детали перед подтверждением.' : null,
          updatedAt: new Date(baseTime),
          updatedByUserId: organizerId,
        },
        update: {
          state: index % 4 === 0 ? OrgConversationState.NEEDS_REVIEW : index % 4 === 1 ? OrgConversationState.WAITING_VOLUNTEER : OrgConversationState.OPEN,
          internalNote: index % 4 === 0 ? 'Учебная пометка: проверить детали перед подтверждением.' : null,
          updatedAt: new Date(baseTime),
          updatedByUserId: organizerId,
        },
      });
    }
  }
  console.log(`Seeded ${applications.length} conversations with demo messages`);
}

async function seedModerationReports(volunteerUsers: { id: string; email: string }[], moderatorId: string | null): Promise<void> {
  const opportunities = await prisma.opportunity.findMany({
    where: { id: { startsWith: 'seed-opp' } },
    orderBy: { id: 'asc' },
    select: { id: true, title: true },
    take: 30,
  });
  const messages = await prisma.message.findMany({
    where: { id: { startsWith: 'seed-msg' } },
    orderBy: { id: 'asc' },
    select: { id: true, text: true },
    take: 20,
  });
  const reasons = [
    ['outdated_information', 'В описании указано старое время сбора, нужна проверка.'],
    ['duplicate_report', 'Похоже на повторный сигнал по той же возможности.'],
    ['unclear_description', 'Описание учебно неполное, стоит уточнить задачи волонтёров.'],
    ['message_question', 'Сообщение требует проверки модератором в рамках demo-flow.'],
  ] as const;

  for (let index = 0; index < 30; index++) {
    const useMessage = index % 4 === 2 && messages.length > 0;
    const useUser = index % 10 === 7;
    const targetType = useUser ? ModerationTargetType.USER : useMessage ? ModerationTargetType.MESSAGE : ModerationTargetType.OPPORTUNITY;
    const target = useUser
      ? { id: volunteerUsers[index % volunteerUsers.length].id, label: `Demo user ${index + 1}` }
      : useMessage
        ? { id: messages[index % messages.length].id, label: messages[index % messages.length].text.slice(0, 80) }
        : { id: opportunities[index % opportunities.length].id, label: opportunities[index % opportunities.length].title };
    const status =
      index % 6 === 0
        ? ModerationReportStatus.IN_REVIEW
        : index % 6 === 1
          ? ModerationReportStatus.RESOLVED
          : index % 6 === 2
            ? ModerationReportStatus.REJECTED
            : ModerationReportStatus.OPEN;
    const [reason, details] = reasons[index % reasons.length];
    const createdAt = new Date(Date.UTC(2026, 4, 1 + (index % 20), 8, 0, 0));
    await prisma.moderationReport.upsert({
      where: { id: `seed-report-${String(index + 1).padStart(3, '0')}` },
      create: {
        id: `seed-report-${String(index + 1).padStart(3, '0')}`,
        status,
        targetType,
        targetId: target.id,
        targetLabel: target.label,
        reason,
        details,
        reporterId: volunteerUsers[index % volunteerUsers.length]?.id ?? null,
        assignedToUserId: status === ModerationReportStatus.IN_REVIEW || status === ModerationReportStatus.RESOLVED ? moderatorId : null,
        createdAt,
        updatedAt: createdAt,
        lastActionNote: status === ModerationReportStatus.RESOLVED ? 'Учебный сигнал обработан.' : null,
      },
      update: {
        status,
        targetType,
        targetId: target.id,
        targetLabel: target.label,
        reason,
        details,
        reporterId: volunteerUsers[index % volunteerUsers.length]?.id ?? null,
        assignedToUserId: status === ModerationReportStatus.IN_REVIEW || status === ModerationReportStatus.RESOLVED ? moderatorId : null,
        updatedAt: createdAt,
        lastActionNote: status === ModerationReportStatus.RESOLVED ? 'Учебный сигнал обработан.' : null,
      },
    });

    if (moderatorId && status !== ModerationReportStatus.OPEN) {
      await prisma.moderationReportHistoryEntry.upsert({
        where: { id: `seed-report-history-${String(index + 1).padStart(3, '0')}` },
        create: {
          id: `seed-report-history-${String(index + 1).padStart(3, '0')}`,
          reportId: `seed-report-${String(index + 1).padStart(3, '0')}`,
          actorId: moderatorId,
          actorName: 'Demo Moderator',
          action: status,
          fromStatus: ModerationReportStatus.OPEN,
          toStatus: status,
          note: status === ModerationReportStatus.REJECTED ? 'Учебный пример отклонения дубля.' : 'Учебное изменение статуса.',
          createdAt: new Date(createdAt.getTime() + 60 * 60 * 1000),
        },
        update: {
          actorId: moderatorId,
          action: status,
          fromStatus: ModerationReportStatus.OPEN,
          toStatus: status,
          note: status === ModerationReportStatus.REJECTED ? 'Учебный пример отклонения дубля.' : 'Учебное изменение статуса.',
        },
      });
    }
  }
  console.log('Seeded moderation reports');
}

async function printDemoCoverageSummary(): Promise<void> {
  const publicWhere = {
    id: { startsWith: 'seed-opp' },
    isHidden: { not: true },
    isDraft: { not: true },
    isArchived: { not: true },
    isClosed: { not: true },
  };
  const [users, organizations, opportunities, activeOpportunities, applications, reviews, conversations, messages, reports, hours, certificates] = await Promise.all([
    prisma.user.count({ where: { OR: [{ email: { endsWith: '@dobro.local' } }, { email: { endsWith: '@volunex.local' } }, { email: { endsWith: '@example.local' } }] } }),
    prisma.organization.count({ where: { id: { startsWith: 'seed-org' } } }),
    prisma.opportunity.count({ where: { id: { startsWith: 'seed-opp' } } }),
    prisma.opportunity.count({ where: publicWhere }),
    prisma.application.count({ where: { opportunityId: { startsWith: 'seed-opp' } } }),
    prisma.review.count({ where: { opportunityId: { startsWith: 'seed-opp' } } }),
    prisma.conversation.count({ where: { opportunityId: { startsWith: 'seed-opp' } } }),
    prisma.message.count({ where: { id: { startsWith: 'seed-msg' } } }),
    prisma.moderationReport.count({ where: { id: { startsWith: 'seed-report' } } }),
    prisma.hourEntry.count({ where: { opportunityId: { startsWith: 'seed-opp' } } }),
    prisma.certificate.count({ where: { id: { startsWith: 'seed-cert' } } }),
  ]);
  const activeRows = await prisma.opportunity.findMany({
    where: publicWhere,
    select: { title: true, category: true, location: true, date: true, type: true, tags: true },
  });
  const countMatching = (predicate: (row: (typeof activeRows)[number]) => boolean) => activeRows.filter(predicate).length;
  const isWeekend = (date: string) => {
    const day = new Date(`${date.slice(0, 10)}T00:00:00Z`).getUTCDay();
    return day === 0 || day === 6;
  };

  console.log('');
  console.log('--- Demo dataset summary ---');
  console.log(`users=${users}, organizations=${organizations}, opportunities=${opportunities}, activeOpportunities=${activeOpportunities}`);
  console.log(`applications=${applications}, reviews=${reviews}, conversations=${conversations}, messages=${messages}`);
  console.log(`moderationReports=${reports}, hourEntries=${hours}, certificates=${certificates}`);
  console.log('--- Coverage checks ---');
  console.log(`animal Moscow=${countMatching((row) => row.category === 'animals' && (row.location ?? '').includes('Москва'))}`);
  console.log(`animal Kazan=${countMatching((row) => row.category === 'animals' && (row.location ?? '').includes('Казань'))}`);
  console.log(`ecology weekend=${countMatching((row) => row.category === 'ecology' && (isWeekend(row.date) || row.tags.includes('выходные')))}`);
  console.log(`children/education=${countMatching((row) => row.category === 'children' || row.category === 'education')}`);
  console.log(`elderly/social/health=${countMatching((row) => ['elderly', 'social', 'health'].includes(row.category))}`);
  console.log(`online=${countMatching((row) => row.category === 'online' || row.type === OpportunityType.Remote || row.tags.includes('онлайн'))}`);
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
  const moderatorUser = await prisma.user.findFirst({
    where: { email: { in: ['moderator.demo001@dobro.local', 'moderator@volunex.local'] } },
    select: { id: true },
  });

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

  const imageUrls = OPPORTUNITIES.map((opportunity) => demoImageUrl(opportunity));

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
        isVerified: org.isVerified ?? false,
        verifiedAt: org.isVerified ? new Date('2026-01-15T09:00:00Z') : null,
      },
      update: {
        name: org.name,
        address: org.address,
        contactEmail: org.contactEmail,
        contactPhone: org.contactPhone ?? null,
        isVerified: org.isVerified ?? false,
        verifiedAt: org.isVerified ? new Date('2026-01-15T09:00:00Z') : null,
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
  await seedOrganizationWorkflows(organizerUsersByEmail, moderatorUser?.id ?? null);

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
    const flags = opportunityStateFlags(o);
    const isRemote = o.type === OpportunityType.Remote;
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
        isDraft: flags.isDraft,
        isClosed: flags.isClosed,
        closedAt: flags.closedAt,
        isArchived: flags.isArchived,
        archivedAt: flags.archivedAt,
        isHidden: flags.isHidden,
        hiddenReason: flags.hiddenReason,
        hiddenAt: flags.hiddenAt,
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
        isDraft: flags.isDraft,
        isClosed: flags.isClosed,
        closedAt: flags.closedAt,
        isArchived: flags.isArchived,
        archivedAt: flags.archivedAt,
        isHidden: flags.isHidden,
        hiddenReason: flags.hiddenReason,
        hiddenAt: flags.hiddenAt,
      },
    });
  }
  console.log(`Upserted ${OPPORTUNITIES.length} opportunities`);

  for (let vi = 0; vi < SEED_VOLUNTEERS.length; vi++) {
    const vol = volunteerUsers[vi];
    const targetH = SEED_VOLUNTEERS[vi].targetHours;
    const oppIndices = completedOppIndicesForVolunteer(vi, targetH);
    const hoursParts = splitHours(targetH, oppIndices.length);
    if (!vol || oppIndices.length === 0) continue;

    for (let j = 0; j < oppIndices.length; j++) {
      const oppIdx = oppIndices[j];
      const completedOpportunity = OPPORTUNITIES[oppIdx];
      const oppId = completedOpportunity.id;
      const completedOrg = organizationForSeedIndex(completedOpportunity.orgIndex);
      const completedOwner = organizerUsersByEmail.get(completedOrg.ownerEmail) ?? organizer;
      const hrs = hoursParts[j] ?? targetH / oppIndices.length;
      const completedAppliedDate = new Date(Date.UTC(2024, vi % 12, 1 + (vi % 24), 10, 0, 0));

      await prisma.application.upsert({
        where: { opportunityId_volunteerId: { opportunityId: oppId, volunteerId: vol.id } },
        create: {
          id: `seed-app-completed-${vi}-${oppIdx}`,
          opportunityId: oppId,
          volunteerId: vol.id,
          status: ApplicationStatus.COMPLETED,
          appliedDate: completedAppliedDate,
          method: 'FORM',
          completedAt: new Date(`${completedOpportunity.date}T15:00:00Z`),
        },
        update: { status: ApplicationStatus.COMPLETED, completedAt: new Date(`${completedOpportunity.date}T15:00:00Z`) },
      });

      const heId = `seed-hour-completed-${vi}-${oppIdx}`;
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

  const futureOpps = OPPORTUNITIES.filter(isPublicActiveSeedOpportunity);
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
          id: `seed-app-future-${o.id}-${v}`,
          opportunityId: o.id,
          volunteerId: vol.id,
          status: st,
          appliedDate: new Date(Date.UTC(2026, 4, 1 + ((fi + v) % 20), 10, 0, 0)),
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
          id: `seed-app-waitlist-${plan.opportunityId}-approved-${volIndex}`,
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
          id: `seed-app-waitlist-${plan.opportunityId}-waitlisted-${idx}`,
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
        id: 'seed-app-conversation-demo',
        opportunityId: demoOpportunityId,
        volunteerId: demoVolunteer.id,
        status: ApplicationStatus.PENDING,
        appliedDate: new Date('2026-04-20T10:00:00Z'),
        method: 'FORM',
        formPayload: {
          phone: '+7 (000) 000-20-26',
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
          phone: '+7 (000) 000-20-26',
          motivation: 'Хочу помочь провести эко-квест для школьников и умею работать с группами.',
          availability: 'Готов(а) участвовать весь день мероприятия',
        },
        waitlistPosition: null,
      },
    });

    await prisma.conversation.upsert({
      where: { applicationId: demoApplication.id },
      create: {
        id: 'seed-conv-legacy-demo',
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
  await seedExpandedApplications(volunteerUsers);
  await seedExpandedReviews();
  await seedAdditionalHoursAndCertificates(volunteerUsers);
  await seedConversationsAndMessages(organizerUsersByEmail);
  await seedModerationReports(volunteerUsers, moderatorUser?.id ?? null);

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

  await printDemoCoverageSummary();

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
