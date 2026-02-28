
import { Opportunity, OpportunityType, PlatformSettings, User, UserRole, UserStatus, Application, ApplicationMethod, ApplicationStatus, Conversation, OrgVerificationRequest, OrgVerificationStatus, ModerationReport, ModerationReportStatus, ModerationTargetType, ModerationSettings, HourEntry, HourEntryStatus, Certificate, OrgInvite, OrgInviteStatus, OrgMember, OrgMemberRole, OrgConversationAssignment, OrgConversationPriority, OrgQuickReply, OrgConversationMeta, OrgConversationState, Notification, NotificationType, Review, ReviewTargetType, AuditEvent } from './types';

export const DEFAULT_MODERATION_SETTINGS: ModerationSettings = {
  slaHours: 24,
  reportReasons: ['Оскорбления', 'Спам или реклама', 'Подозрение на мошенничество', 'Некорректный контент', 'Другое'],
  resolveReasons: ['violation_found', 'no_violation', 'false_report', 'resolved_by_user', 'other'],
  rejectReasons: ['false_report', 'insufficient_data', 'duplicate', 'other'],
  noteTemplates: ['violation_confirmed', 'false_report', 'requested_details', 'content_removed'],
};

export const PLATFORM_SETTINGS: PlatformSettings = {
  categories: ['Экология', 'Образование', 'Помощь животным', 'Социальная помощь', 'Культура', 'Спорт', 'Помощь голодающим'],
  maxFilesPerUpload: 6,
  maxUploadSizeBytes: 10 * 1024 * 1024,
  allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
  moderationSettings: DEFAULT_MODERATION_SETTINGS,
};

export const MOCK_USER_VOLUNTEER: User = {
  id: 'u1',
  name: 'Елена Рыбакова',
  email: 'elena@example.com',
  role: UserRole.VOLUNTEER,
  status: UserStatus.ACTIVE,
  avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=200',
  skills: ['Преподавание', 'Фотография', 'Кулинария'],
  locale: 'ru',
  impactHours: 124,
  city: 'Москва',
  bio: 'Верю, что маленькие шаги меняют мир. Люблю природу и помогать людям.',
  telegram: '@elena',
  phone: '+7 (999) 111-22-33'
};

export const MOCK_USER_ORGANIZER: User = {
  id: 'u2',
  name: 'Мария Иванова',
  email: 'maria@greenearth.org',
  role: UserRole.ORGANIZER,
  status: UserStatus.ACTIVE,
  avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=200',
  skills: ['Менеджмент', 'Фандрайзинг'],
  locale: 'ru',
  city: 'Москва',
  bio: 'Организую инициативы и команды. Люблю прозрачные процессы и заботу о людях.'
};

export const MOCK_USER_ADMIN: User = {
  id: 'u_admin',
  name: 'Админ Volunex',
  email: 'admin@volunex.dev',
  role: UserRole.ADMIN,
  status: UserStatus.ACTIVE,
  avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent('Админ Volunex')}&background=111827&color=ffffff`,
  skills: ['Модерация', 'Управление'],
  locale: 'ru',
  city: 'Москва',
  bio: 'Администратор демо-окружения. Доступ к модерации и верификации.'
};

export const MOCK_USER_MODERATOR: User = {
  id: 'u_moderator',
  name: 'Модератор Volunex',
  email: 'moderator@volunex.dev',
  role: UserRole.MODERATOR,
  status: UserStatus.ACTIVE,
  avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent('Модератор Volunex')}&background=0f172a&color=ffffff`,
  skills: ['Модерация', 'Служба поддержки'],
  locale: 'ru',
  city: 'Москва',
  bio: 'Модератор демо-окружения. Доступ к очереди жалоб.'
};

export const USERS: User[] = [
  MOCK_USER_VOLUNTEER,
  MOCK_USER_ORGANIZER,
  MOCK_USER_ADMIN,
  MOCK_USER_MODERATOR,
  {
    id: 'u_team_1',
    name: 'Антон Волков',
    email: 'anton@greenearth.org',
    role: UserRole.ORGANIZER,
    status: UserStatus.ACTIVE,
    avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent('Антон Волков')}&background=0ea5e9&color=ffffff`,
    skills: ['Координация', 'Операции'],
    locale: 'ru',
    city: 'Москва',
    bio: 'Координатор команды. Люблю чёткие процессы и быстрые ответы.',
  },
  {
    id: 'u_team_2',
    name: 'Софья Морозова',
    email: 'sofia@greenearth.org',
    role: UserRole.ORGANIZER,
    status: UserStatus.ACTIVE,
    avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent('Софья Морозова')}&background=10b981&color=ffffff`,
    skills: ['Рекрутинг', 'Коммуникации'],
    locale: 'ru',
    city: 'Москва',
    bio: 'Отвечаю за коммуникации и подбор волонтёров.',
  },
  {
    id: 'u3',
    name: 'Иван Петров',
    email: 'ivan@example.com',
    role: UserRole.VOLUNTEER,
    status: UserStatus.ACTIVE,
    avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent('Иван Петров')}&background=random`,
    skills: ['Коммуникации', 'Логистика'],
    locale: 'ru',
    city: 'Москва',
    bio: 'Хочу быть полезным и помогать на событиях. Люблю командную работу.',
    impactHours: 24
  },
  {
    id: 'u4',
    name: 'Алиса Смирнова',
    email: 'alisa@example.com',
    role: UserRole.VOLUNTEER,
    status: UserStatus.ACTIVE,
    avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent('Алиса Смирнова')}&background=random`,
    skills: ['Медиа', 'Фото/видео'],
    locale: 'ru',
    city: 'Санкт-Петербург',
    bio: 'Снимаю, пишу, помогаю. Ищу инициативы, где можно усилить медиа.',
    impactHours: 57
  },
  { id: 'u5', name: 'Дмитрий Козлов', email: 'dmitry@example.com', role: UserRole.VOLUNTEER, status: UserStatus.ACTIVE, avatar: `https://ui-avatars.com/api/?name=D+K&background=0ea5e9&color=fff`, skills: ['Логистика'], locale: 'ru', city: 'Москва', bio: '', impactHours: 12 },
  { id: 'u6', name: 'Ольга Новикова', email: 'olga@example.com', role: UserRole.VOLUNTEER, status: UserStatus.ACTIVE, avatar: `https://ui-avatars.com/api/?name=O+N&background=8b5cf6&color=fff`, skills: ['Образование'], locale: 'ru', city: 'Москва', bio: '', impactHours: 34 },
  { id: 'u7', name: 'Михаил Соколов', email: 'mikhail@example.com', role: UserRole.VOLUNTEER, status: UserStatus.ACTIVE, avatar: `https://ui-avatars.com/api/?name=M+S&background=059669&color=fff`, skills: ['Садоводство'], locale: 'ru', city: 'Москва', bio: '', impactHours: 8 },
  { id: 'u8', name: 'Наталья Волкова', email: 'natalia@example.com', role: UserRole.VOLUNTEER, status: UserStatus.ACTIVE, avatar: `https://ui-avatars.com/api/?name=N+V&background=dc2626&color=fff`, skills: ['IT', 'Обучение'], locale: 'ru', city: 'Москва', bio: '', impactHours: 89 },
  { id: 'u9', name: 'Андрей Морозов', email: 'andrey@example.com', role: UserRole.VOLUNTEER, status: UserStatus.ACTIVE, avatar: `https://ui-avatars.com/api/?name=A+M&background=ca8a04&color=fff`, skills: ['Экология'], locale: 'ru', city: 'Подольск', bio: '', impactHours: 21 },
  { id: 'u10', name: 'Татьяна Кузнецова', email: 'tatyana@example.com', role: UserRole.VOLUNTEER, status: UserStatus.ACTIVE, avatar: `https://ui-avatars.com/api/?name=T+K&background=be185d&color=fff`, skills: ['Забота'], locale: 'ru', city: 'Москва', bio: '', impactHours: 45 },
  { id: 'u11', name: 'Павел Федоров', email: 'pavel@example.com', role: UserRole.VOLUNTEER, status: UserStatus.ACTIVE, avatar: `https://ui-avatars.com/api/?name=P+F&background=0369a1&color=fff`, skills: ['Логистика'], locale: 'ru', city: 'Москва', bio: '', impactHours: 0 },
  { id: 'u12', name: 'Юлия Романова', email: 'yulia@example.com', role: UserRole.VOLUNTEER, status: UserStatus.ACTIVE, avatar: `https://ui-avatars.com/api/?name=Y+R&background=7c3aed&color=fff`, skills: ['Медиа'], locale: 'ru', city: 'Санкт-Петербург', bio: '', impactHours: 67 },
  { id: 'u13', name: 'Сергей Васильев', email: 'sergey@example.com', role: UserRole.VOLUNTEER, status: UserStatus.ACTIVE, avatar: `https://ui-avatars.com/api/?name=S+V&background=0d9488&color=fff`, skills: ['Физ. труд'], locale: 'ru', city: 'Москва', bio: '', impactHours: 15 },
  { id: 'u14', name: 'Екатерина Павлова', email: 'ekaterina@example.com', role: UserRole.VOLUNTEER, status: UserStatus.ACTIVE, avatar: `https://ui-avatars.com/api/?name=E+P&background=e11d48&color=fff`, skills: ['Образование'], locale: 'ru', city: 'Москва', bio: '', impactHours: 32 },
  { id: 'u15', name: 'Алексей Новиков', email: 'alexey@example.com', role: UserRole.VOLUNTEER, status: UserStatus.ACTIVE, avatar: `https://ui-avatars.com/api/?name=A+N&background=4f46e5&color=fff`, skills: ['IT'], locale: 'ru', city: 'Москва', bio: '', impactHours: 120 },
  { id: 'u16', name: 'Марина Семёнова', email: 'marina@example.com', role: UserRole.VOLUNTEER, status: UserStatus.ACTIVE, avatar: `https://ui-avatars.com/api/?name=M+S&background=f59e0b&color=fff`, skills: ['Культура'], locale: 'ru', city: 'Москва', bio: '', impactHours: 28 },
  { id: 'u17', name: 'Никита Егоров', email: 'nikita@example.com', role: UserRole.VOLUNTEER, status: UserStatus.ACTIVE, avatar: `https://ui-avatars.com/api/?name=N+E&background=10b981&color=fff`, skills: ['Экология'], locale: 'ru', city: 'Москва', bio: '', impactHours: 5 },
  { id: 'u18', name: 'Виктория Крылова', email: 'viktoria@example.com', role: UserRole.VOLUNTEER, status: UserStatus.ACTIVE, avatar: `https://ui-avatars.com/api/?name=V+K&background=6366f1&color=fff`, skills: ['Помощь'], locale: 'ru', city: 'Москва', bio: '', impactHours: 56 },
  { id: 'u19', name: 'Артём Борисов', email: 'artem@example.com', role: UserRole.VOLUNTEER, status: UserStatus.ACTIVE, avatar: `https://ui-avatars.com/api/?name=A+B&background=14b8a6&color=fff`, skills: ['Координация'], locale: 'ru', city: 'Москва', bio: '', impactHours: 41 },
  { id: 'u20', name: 'Полина Виноградова', email: 'polina@example.com', role: UserRole.VOLUNTEER, status: UserStatus.ACTIVE, avatar: `https://ui-avatars.com/api/?name=P+V&background=a855f7&color=fff`, skills: ['Образование'], locale: 'ru', city: 'Москва', bio: '', impactHours: 19 }
];

export const ORG_MEMBERS: OrgMember[] = [
  {
    id: 'om_1',
    organizationId: 'org_u2',
    userId: 'u2',
    role: OrgMemberRole.OWNER,
    addedAt: new Date('2025-10-01T10:00:00.000Z').toISOString(),
  },
  {
    id: 'om_2',
    organizationId: 'org_u2',
    userId: 'u_team_1',
    role: OrgMemberRole.MANAGER,
    addedAt: new Date('2025-11-05T10:00:00.000Z').toISOString(),
    invitedByUserId: 'u2',
  },
  {
    id: 'om_3',
    organizationId: 'org_u2',
    userId: 'u_team_2',
    role: OrgMemberRole.RECRUITER,
    addedAt: new Date('2025-11-20T10:00:00.000Z').toISOString(),
    invitedByUserId: 'u2',
  },
];

export const ORG_INVITES: OrgInvite[] = [
  {
    id: 'oi_1',
    organizationId: 'org_u2',
    email: 'new.member@greenearth.org',
    role: OrgMemberRole.VIEWER,
    token: 'inv_demo_token_1',
    status: OrgInviteStatus.PENDING,
    createdAt: new Date('2026-01-15T10:00:00.000Z').toISOString(),
    createdByUserId: 'u2',
  },
];

export const ORG_CONVERSATION_ASSIGNMENTS: OrgConversationAssignment[] = [
  {
    id: 'oa_1',
    organizationId: 'org_u2',
    conversationId: 'c1',
    assignedToUserId: 'u_team_2',
    assignedByUserId: 'u2',
    assignedAt: new Date('2026-01-20T10:00:00.000Z').toISOString(),
    slaDueAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
    priority: OrgConversationPriority.HIGH,
  },
];

export const ORG_QUICK_REPLIES: OrgQuickReply[] = [
  {
    id: 'oq_1',
    organizationId: 'org_u2',
    title: 'Спасибо за отклик',
    text: 'Спасибо за отклик! Мы посмотрим анкету и вернёмся к вам в течение суток. Если есть вопросы — пишите сюда.',
    createdByUserId: 'u2',
    createdAt: new Date('2026-01-10T10:00:00.000Z').toISOString(),
  },
  {
    id: 'oq_2',
    organizationId: 'org_u2',
    title: 'Уточнение времени',
    text: 'Подскажите, пожалуйста, в какие дни и часы вам удобнее участвовать? Это поможет быстрее подобрать задачу.',
    createdByUserId: 'u_team_2',
    createdAt: new Date('2026-01-11T10:00:00.000Z').toISOString(),
  },
];

export const ORG_CONVERSATION_METAS: OrgConversationMeta[] = [
  {
    id: 'ocm_1',
    organizationId: 'org_u2',
    conversationId: 'c1',
    state: OrgConversationState.NEEDS_REVIEW,
    internalNote: 'Похоже, волонтёр опытный. Уточнить доступность по выходным и готовность работать в команде.',
    updatedAt: new Date('2026-01-21T10:00:00.000Z').toISOString(),
    updatedByUserId: 'u_team_2',
  },
];

export const OPPORTUNITIES: Opportunity[] = [
  {
    id: 'o1',
    title: 'Восстановление городского сада',
    organizerId: 'u2',
    organization: 'Зеленая Инициатива',
    location: 'Парк Горького, Москва',
    geo: { lat: 55.7299, lng: 37.6036 },
    date: '12 Окт 2024',
    type: OpportunityType.EVENT,
    description: 'Наш исторический сад нуждается в любви и заботе. Мы ищем волонтеров, готовых провести выходной на свежем воздухе. Мы предоставим весь необходимый инвентарь, саженцы редких растений и горячий чай. Ваша задача — помочь в высадке аллеи и восстановлении цветочных клумб.',
    imageUrl: 'https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80',
    category: 'Экология',
    spotsTotal: 20,
    spotsFilled: 18,
    tags: ['На природе', 'Садоводство', 'Семья']
  },
  {
    id: 'o2',
    title: 'Обучение пенсионеров IT',
    organizerId: 'u2',
    organization: 'Серебряный Век',
    location: 'Онлайн',
    date: 'Постоянно',
    type: OpportunityType.REMOTE,
    description: 'Многие пожилые люди чувствуют себя изолированными в цифровом мире. Помогите им освоить смартфоны, мессенджеры и видеозвонки, чтобы они могли видеть своих внуков. Курс состоит из 4 занятий по 45 минут.',
    imageUrl: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80',
    category: 'Образование',
    spotsTotal: 50,
    spotsFilled: 45,
    tags: ['IT', 'Забота', 'Удаленно']
  },
  {
    id: 'o3',
    title: 'Логистика банка еды',
    organizerId: 'org_other_1',
    organization: 'Городской Урожай',
    location: 'Санкт-Петербург',
    geo: { lat: 59.9386, lng: 30.3141 },
    date: 'Каждую субботу',
    type: OpportunityType.LONG_TERM,
    description: 'Каждую неделю мы собираем тонны продуктов, чтобы передать их нуждающимся семьям. Нам нужны сильные руки и добрые сердца для сортировки, упаковки и погрузки продуктовых наборов на складе.',
    imageUrl: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80',
    category: 'Помощь голодающим',
    spotsTotal: 10,
    spotsFilled: 2,
    tags: ['Физический труд', 'Склад']
  },
  {
    id: 'o4',
    title: 'Уборка побережья',
    organizerId: 'org_other_2',
    organization: 'Стражи Океана',
    location: 'Сочи',
    geo: { lat: 43.5855, lng: 39.7231 },
    date: '05 Ноя 2024',
    type: OpportunityType.EVENT,
    description: 'Пляж — это лицо города. Давайте вместе очистим береговую линию от пластика перед зимним сезоном. Это отличная возможность встретить единомышленников и сделать город чище. После уборки — пикник!',
    imageUrl: 'https://images.unsplash.com/photo-1621451537084-482c73073a0f?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80',
    category: 'Экология',
    spotsTotal: 100,
    spotsFilled: 89,
    tags: ['На природе', 'Экология']
  }
];

export const APPLICATIONS: Application[] = [
  {
    id: 'a1',
    opportunityId: 'o1',
    volunteerId: 'u3',
    volunteerName: 'Иван Петров',
    status: ApplicationStatus.PENDING,
    appliedDate: '2023-10-01',
    method: ApplicationMethod.FORM,
    form: { phone: '+7 (999) 111-11-11', telegram: '@ivan_p', motivation: 'Хочу помогать с садом, есть опыт волонтёрства.', availability: 'Выходные' }
  },
  {
    id: 'a2',
    opportunityId: 'o1',
    volunteerId: 'u4',
    volunteerName: 'Алиса Смирнова',
    status: ApplicationStatus.APPROVED,
    appliedDate: '2023-09-28',
    method: ApplicationMethod.FORM,
    form: { phone: '+7 (999) 222-22-22', motivation: 'Готова снимать процесс и делать контент для соцсетей.', experience: '2 года в медиа-волонтёрстве' }
  },
  {
    id: 'a3',
    opportunityId: 'o3',
    volunteerId: 'u1',
    volunteerName: 'Елена Рыбакова',
    status: ApplicationStatus.APPROVED,
    appliedDate: '2023-09-15'
  },
  {
    id: 'a4',
    opportunityId: 'o1',
    volunteerId: 'u1',
    volunteerName: 'Елена Рыбакова',
    status: ApplicationStatus.PENDING,
    appliedDate: '2023-10-02',
    method: ApplicationMethod.FORM,
    form: { phone: '+7 (999) 111-22-33', telegram: '@elena', motivation: 'Верю, что маленькие шаги меняют мир. Люблю природу.', availability: 'Сб–Вс' }
  },
  {
    id: 'a5',
    opportunityId: 'o2',
    volunteerId: 'u1',
    volunteerName: 'Елена Рыбакова',
    status: ApplicationStatus.APPROVED,
    appliedDate: '2023-09-20'
  },
  { id: 'a6', opportunityId: 'o1', volunteerId: 'u5', volunteerName: 'Дмитрий Козлов', status: ApplicationStatus.PENDING, appliedDate: '2024-10-05', method: ApplicationMethod.FORM, form: { phone: '+7 (999) 333-33-33', motivation: 'Логист по профессии, могу помочь с организацией.', availability: 'По вечерам в будни' } },
  { id: 'a7', opportunityId: 'o1', volunteerId: 'u6', volunteerName: 'Ольга Новикова', status: ApplicationStatus.PENDING, appliedDate: '2024-10-04' },
  { id: 'a8', opportunityId: 'o1', volunteerId: 'u7', volunteerName: 'Михаил Соколов', status: ApplicationStatus.APPROVED, appliedDate: '2024-09-28', method: ApplicationMethod.FORM, form: { telegram: '@mikhail_s', motivation: 'Садовод-любитель, хочу передать опыт.', availability: 'Воскресенья' } },
  { id: 'a9', opportunityId: 'o1', volunteerId: 'u8', volunteerName: 'Наталья Волкова', status: ApplicationStatus.PENDING, appliedDate: '2024-10-06', method: ApplicationMethod.FORM, form: { phone: '+7 (999) 444-44-44', motivation: 'Преподаю IT, готова вести занятия для пенсионеров.', experience: '5 лет преподавания' } },
  { id: 'a10', opportunityId: 'o1', volunteerId: 'u9', volunteerName: 'Андрей Морозов', status: ApplicationStatus.APPROVED, appliedDate: '2024-09-25' },
  { id: 'a11', opportunityId: 'o2', volunteerId: 'u5', volunteerName: 'Дмитрий Козлов', status: ApplicationStatus.PENDING, appliedDate: '2024-10-01', method: ApplicationMethod.FORM, form: { phone: '+7 (999) 333-33-33', motivation: 'Готов помогать с обучением пенсионеров цифровой грамотности.', availability: 'Среда, четверг' } },
  { id: 'a12', opportunityId: 'o2', volunteerId: 'u8', volunteerName: 'Наталья Волкова', status: ApplicationStatus.APPROVED, appliedDate: '2024-09-18', method: ApplicationMethod.FORM, form: { phone: '+7 (999) 444-44-44', motivation: 'Преподаю IT, готова вести занятия.', experience: '5 лет преподавания' } },
  { id: 'a13', opportunityId: 'o1', volunteerId: 'u10', volunteerName: 'Татьяна Кузнецова', status: ApplicationStatus.PENDING, appliedDate: '2024-10-07', method: ApplicationMethod.FORM, form: { telegram: '@tatyana_k', motivation: 'Работаю в сфере заботы о пожилых, хочу участвовать в экопроектах.', availability: 'Субботы' } },
  { id: 'a14', opportunityId: 'o1', volunteerId: 'u11', volunteerName: 'Павел Федоров', status: ApplicationStatus.APPROVED, appliedDate: '2024-09-20' },
  { id: 'a15', opportunityId: 'o2', volunteerId: 'u10', volunteerName: 'Татьяна Кузнецова', status: ApplicationStatus.PENDING, appliedDate: '2024-10-02', method: ApplicationMethod.FORM, form: { telegram: '@tatyana_k', motivation: 'Готова помогать с обучением пожилых людей.', availability: 'Выходные' } },
  { id: 'a16', opportunityId: 'o2', volunteerId: 'u6', volunteerName: 'Ольга Новикова', status: ApplicationStatus.APPROVED, appliedDate: '2024-09-22', method: ApplicationMethod.FORM, form: { motivation: 'Образование и педагогика — моя сфера.', experience: 'Обучение взрослых' } },
  { id: 'a17', opportunityId: 'o1', volunteerId: 'u12', volunteerName: 'Юлия Романова', status: ApplicationStatus.PENDING, appliedDate: '2024-10-08', method: ApplicationMethod.FORM, form: { phone: '+7 (999) 555-55-55', motivation: 'Медиа и экология — хочу совместить.', availability: 'Гибкий график' } },
  { id: 'a18', opportunityId: 'o1', volunteerId: 'u13', volunteerName: 'Сергей Васильев', status: ApplicationStatus.APPROVED, appliedDate: '2024-09-15' },
  { id: 'a19', opportunityId: 'o2', volunteerId: 'u14', volunteerName: 'Екатерина Павлова', status: ApplicationStatus.PENDING, appliedDate: '2024-10-03', method: ApplicationMethod.FORM, form: { telegram: '@ekaterina_p', motivation: 'Учитель, хочу вести занятия для старшего поколения.', experience: 'Школа, курсы для взрослых' } },
  { id: 'a20', opportunityId: 'o2', volunteerId: 'u15', volunteerName: 'Алексей Новиков', status: ApplicationStatus.APPROVED, appliedDate: '2024-09-10' },
  { id: 'a21', opportunityId: 'o1', volunteerId: 'u14', volunteerName: 'Екатерина Павлова', status: ApplicationStatus.PENDING, appliedDate: '2024-10-09', method: ApplicationMethod.FORM, form: { motivation: 'Готова выходить на субботники и помогать с садом.', availability: 'Суббота' } },
  { id: 'a22', opportunityId: 'o1', volunteerId: 'u15', volunteerName: 'Алексей Новиков', status: ApplicationStatus.PENDING, appliedDate: '2024-10-10' },
  { id: 'a23', opportunityId: 'o2', volunteerId: 'u16', volunteerName: 'Марина Семёнова', status: ApplicationStatus.APPROVED, appliedDate: '2024-09-12' },
  { id: 'a24', opportunityId: 'o1', volunteerId: 'u16', volunteerName: 'Марина Семёнова', status: ApplicationStatus.PENDING, appliedDate: '2024-10-11' },
  { id: 'a25', opportunityId: 'o2', volunteerId: 'u17', volunteerName: 'Никита Егоров', status: ApplicationStatus.PENDING, appliedDate: '2024-10-04', method: ApplicationMethod.FORM, form: { phone: '+7 (999) 666-66-66', motivation: 'Студент, хочу помогать с IT для пенсионеров.', availability: 'Вечера' } },
  { id: 'a26', opportunityId: 'o1', volunteerId: 'u17', volunteerName: 'Никита Егоров', status: ApplicationStatus.APPROVED, appliedDate: '2024-09-08' },
  { id: 'a27', opportunityId: 'o2', volunteerId: 'u18', volunteerName: 'Виктория Крылова', status: ApplicationStatus.PENDING, appliedDate: '2024-10-05', method: ApplicationMethod.FORM, form: { telegram: '@viktoria_k', motivation: 'Соцработник, готова помогать на занятиях.', availability: 'Пн, Ср, Пт' } },
  { id: 'a28', opportunityId: 'o1', volunteerId: 'u18', volunteerName: 'Виктория Крылова', status: ApplicationStatus.PENDING, appliedDate: '2024-10-12', method: ApplicationMethod.FORM, form: { motivation: 'Помощь людям и природе — мои приоритеты.', availability: 'Выходные' } },
  { id: 'a29', opportunityId: 'o2', volunteerId: 'u19', volunteerName: 'Артём Борисов', status: ApplicationStatus.APPROVED, appliedDate: '2024-09-05' },
  { id: 'a30', opportunityId: 'o1', volunteerId: 'u19', volunteerName: 'Артём Борисов', status: ApplicationStatus.PENDING, appliedDate: '2024-10-13' },
  { id: 'a31', opportunityId: 'o2', volunteerId: 'u20', volunteerName: 'Полина Виноградова', status: ApplicationStatus.PENDING, appliedDate: '2024-10-06', method: ApplicationMethod.FORM, form: { phone: '+7 (999) 777-77-77', motivation: 'Педагог, хочу вести занятия по смартфонам и мессенджерам.', experience: 'Образование, волонтёрство' } },
  { id: 'a32', opportunityId: 'o1', volunteerId: 'u20', volunteerName: 'Полина Виноградова', status: ApplicationStatus.APPROVED, appliedDate: '2024-09-01', method: ApplicationMethod.FORM, form: { motivation: 'Участвовала в прошлом сезоне, хочу снова.', availability: 'Сб–Вс' } }
];

export const MOCK_CONVERSATIONS: Conversation[] = [
  {
    id: 'c1',
    applicationId: 'a4',
    volunteerId: 'u1',
    volunteerName: MOCK_USER_VOLUNTEER.name,
    volunteerAvatar: MOCK_USER_VOLUNTEER.avatar,
    organizerId: 'u2',
    organizerName: 'Зеленая Инициатива',
    organizerAvatar: MOCK_USER_ORGANIZER.avatar,
    opportunityId: 'o1',
    opportunityTitle: 'Восстановление городского сада',
    applicationStatus: ApplicationStatus.PENDING,
    unread: true,
    messages: [
      { id: 'm1', senderId: 'u1', text: 'Здравствуйте! Я подала заявку на участие. У меня есть свой садовый инвентарь, нужно ли его брать?', timestamp: '10:05', isSystem: false },
      { id: 'm2', senderId: 'org_o1', text: 'Добрый день, Елена! Это было бы здорово, но мы выдаем все необходимое.', timestamp: '10:15', isSystem: false },
    ]
  },
  {
    id: 'c2',
    applicationId: 'a5',
    volunteerId: 'u1',
    volunteerName: MOCK_USER_VOLUNTEER.name,
    volunteerAvatar: MOCK_USER_VOLUNTEER.avatar,
    organizerId: 'u2',
    organizerName: 'Серебряный Век',
    organizerAvatar: 'https://ui-avatars.com/api/?name=S+V&background=random',
    opportunityId: 'o2',
    opportunityTitle: 'Обучение пенсионеров IT',
    applicationStatus: ApplicationStatus.APPROVED,
    unread: false,
    messages: [
        { id: 'm_sys_1', senderId: 'system', text: 'Заявка одобрена', timestamp: 'Вчера', isSystem: true },
        { id: 'm3', senderId: 'org_o2', text: 'Елена, рады видеть вас в команде! Первое занятие в среду.', timestamp: '09:30', isSystem: false }
    ]
  }
];

export const ORG_VERIFICATION_REQUESTS: OrgVerificationRequest[] = [
  {
    id: 'ver_1',
    orgUserId: 'u2',
    orgName: 'Зеленая Инициатива',
    website: 'https://example.org',
    inn: '7700000000',
    contactName: 'Мария Иванова',
    contactEmail: 'maria@greenearth.org',
    contactPhone: '+7 (999) 222-33-44',
    attachments: [],
    status: OrgVerificationStatus.IN_REVIEW,
    submittedAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
    reviewerNote: 'В очереди на проверку (демо).'
  }
];

export const MODERATION_REPORTS: ModerationReport[] = [
  {
    id: 'rep_1',
    status: ModerationReportStatus.OPEN,
    targetType: ModerationTargetType.OPPORTUNITY,
    targetId: 'o3',
    targetLabel: 'Логистика банка еды',
    reason: 'Подозрение на мошенничество',
    details: 'Пользователь сообщает, что организация просит оплату за участие.',
    reporterId: 'u1',
    assignedToUserId: undefined,
    history: [
      { id: 'h_rep1_1', reportId: 'rep_1', actorId: 'u1', actorName: 'Елена Рыбакова', action: 'OPEN', toStatus: ModerationReportStatus.OPEN, createdAt: new Date(Date.now() - 10 * 3600 * 1000).toISOString() },
    ],
    createdAt: new Date(Date.now() - 10 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 10 * 3600 * 1000).toISOString(),
  },
  {
    id: 'rep_2',
    status: ModerationReportStatus.IN_REVIEW,
    targetType: ModerationTargetType.USER,
    targetId: 'u3',
    targetLabel: 'Иван Петров',
    reason: 'Оскорбления в чате',
    details: 'Несколько сообщений с токсичным тоном.',
    reporterId: 'u4',
    assignedToUserId: 'u_moderator',
    history: [
      { id: 'h_rep2_1', reportId: 'rep_2', actorId: 'u4', actorName: 'Алиса Смирнова', action: 'OPEN', toStatus: ModerationReportStatus.OPEN, createdAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString() },
      { id: 'h_rep2_2', reportId: 'rep_2', actorId: 'u_moderator', actorName: 'Модератор Volunex', action: 'IN_REVIEW', fromStatus: ModerationReportStatus.OPEN, toStatus: ModerationReportStatus.IN_REVIEW, note: 'Запрошены детали у заявителя (демо).', createdAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString() },
    ],
    createdAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
    lastActionNote: 'Запрошены детали у заявителя (демо).',
  },
  {
    id: 'rep_3',
    status: ModerationReportStatus.OPEN,
    targetType: ModerationTargetType.OPPORTUNITY,
    targetId: 'o1',
    targetLabel: 'Восстановление городского сада',
    reason: 'Спам или реклама',
    details: 'Возможная накрутка отзывов.',
    reporterId: 'u1',
    assignedToUserId: undefined,
    history: [
      { id: 'h_rep3_1', reportId: 'rep_3', actorId: 'u1', actorName: 'Елена Рыбакова', action: 'OPEN', toStatus: ModerationReportStatus.OPEN, createdAt: new Date(Date.now() - 28 * 3600 * 1000).toISOString() },
    ],
    createdAt: new Date(Date.now() - 28 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 28 * 3600 * 1000).toISOString(),
  },
];

export const HOUR_ENTRIES: HourEntry[] = [
  {
    id: 'h_1',
    volunteerId: 'u1',
    opportunityId: 'o3',
    opportunityTitle: 'Логистика банка еды',
    organizerId: 'org_other_1',
    date: '2024-09-15',
    hours: 4,
    note: 'Сортировка и упаковка наборов.',
    status: HourEntryStatus.VERIFIED,
    createdAt: new Date(Date.now() - 120 * 24 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 119 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 'h_2',
    volunteerId: 'u1',
    opportunityId: 'o1',
    opportunityTitle: 'Восстановление городского сада',
    organizerId: 'u2',
    date: '2024-10-02',
    hours: 3,
    note: 'Высадка растений.',
    status: HourEntryStatus.PENDING,
    createdAt: new Date(Date.now() - 6 * 24 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 6 * 24 * 3600 * 1000).toISOString(),
  }
];

export const CERTIFICATES: Certificate[] = [
  {
    id: 'cert_1',
    volunteerId: 'u1',
    issuedAt: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString(),
    periodLabel: '2024 Q3',
    hoursTotal: 12
  }
];

export const NOTIFICATIONS: Notification[] = [
  {
    id: 'n_1',
    userId: 'u1',
    type: NotificationType.APPLICATION_STATUS_CHANGED,
    title: 'Заявка на "Восстановление городского сада" обновлена',
    body: 'Статус изменился: "На рассмотрении".',
    link: '/my-applications',
    read: false,
    createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'n_2',
    userId: 'u1',
    type: NotificationType.NEW_MESSAGE,
    title: 'Новое сообщение от "Серебряный Век"',
    body: 'Елена, рады видеть вас в команде!',
    link: '/messages',
    read: false,
    createdAt: new Date(Date.now() - 90 * 60 * 1000).toISOString(),
  },
  {
    id: 'n_3',
    userId: 'u2',
    type: NotificationType.OPPORTUNITY_UPDATE,
    title: 'Событие "Уборка побережья" скоро начнется',
    body: 'Напомнить участникам и проверить готовность.',
    link: '/org',
    read: true,
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
  },
];

export const REVIEWS: Review[] = [
  {
    id: 'rev_1',
    authorId: 'u1',
    targetId: 'u2',
    targetType: ReviewTargetType.ORGANIZATION,
    opportunityId: 'o2',
    rating: 5,
    text: 'Теплая коммуникация и четкая организация. Спасибо!',
    createdAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString(),
  },
];

export const AUDIT_EVENTS: AuditEvent[] = [
  {
    id: 'ae_1',
    actorId: 'u_admin',
    actorRole: UserRole.ADMIN,
    action: 'USER_ROLE_UPDATED',
    targetType: 'USER',
    targetId: 'u2',
    details: { role: 'ORGANIZER', prevRole: 'VOLUNTEER' },
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'ae_2',
    actorId: 'u_admin',
    actorRole: UserRole.ADMIN,
    action: 'ORG_VERIFICATION_APPROVED',
    targetType: 'ORG_VERIFICATION',
    targetId: 'v1',
    details: { org: 'GreenEarth', status: 'APPROVED' },
    createdAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'ae_3',
    actorId: 'u_moderator',
    actorRole: UserRole.MODERATOR,
    action: 'MODERATION_REPORT_RESOLVED',
    targetType: 'MODERATION_REPORT',
    targetId: 'r2',
    details: { decision: 'HIDE_OPPORTUNITY' },
    createdAt: new Date(Date.now() - 18 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'ae_4',
    actorId: 'u_admin',
    actorRole: UserRole.ADMIN,
    action: 'PLATFORM_SETTINGS_UPDATED',
    targetType: 'SYSTEM',
    targetId: 'settings',
    details: { maxFilesPerUpload: 6, maxUploadSizeMb: 10 },
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'ae_5',
    actorId: 'u_admin',
    actorRole: UserRole.ADMIN,
    action: 'ORG_INVITE_CREATED',
    targetType: 'ORG_INVITE',
    targetId: 'inv_1',
    details: { email: 'newmember@greenearth.org' },
    createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'ae_6',
    actorId: 'u_admin',
    actorRole: UserRole.ADMIN,
    action: 'ORG_MEMBER_ADDED',
    targetType: 'ORG_MEMBER',
    targetId: 'om_2',
    details: { role: 'RECRUITER' },
    createdAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'ae_7',
    actorId: 'u_admin',
    actorRole: UserRole.ADMIN,
    action: 'ORG_ASSIGNMENT_SET',
    targetType: 'ORG_ASSIGNMENT',
    targetId: 'as_1',
    details: { assignee: 'u_admin', sla: '2h' },
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'ae_8',
    actorId: 'u_moderator',
    actorRole: UserRole.MODERATOR,
    action: 'ORG_CONVERSATION_UPDATED',
    targetType: 'ORG_CONVERSATION_META',
    targetId: 'c1',
    details: { state: 'NEEDS_REVIEW', note: true },
    createdAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'ae_9',
    actorId: 'u_admin',
    actorRole: UserRole.ADMIN,
    action: 'QUICK_REPLY_UPDATED',
    targetType: 'ORG_QUICK_REPLY',
    targetId: 'qr_2',
    details: { title: 'Подтверждение' },
    createdAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'ae_10',
    actorId: 'u_admin',
    actorRole: UserRole.ADMIN,
    action: 'OPPORTUNITY_VISIBILITY_SET',
    targetType: 'OPPORTUNITY',
    targetId: 'o3',
    details: { visibility: 'HIDDEN' },
    createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
  },
];
