import type { Crisis } from '../../hooks/useCrisisSocket';

const now = () => Date.now();
const minutesAgo = (minutes: number) => new Date(now() - minutes * 60 * 1000).toISOString();

export const DEMO_CRISES: Crisis[] = [
  {
    id: 'flood-south',
    title: 'Наводнение в Южном районе',
    description:
      'После сильных осадков часть кварталов подтоплена. Нужна координационная помощь в пункте сбора, доставка воды и поддержка пожилых жителей.',
    severity: 'CRITICAL',
    organization: 'МЧС Добровольцы',
    organizationId: 'org_mchs',
    location: 'Южный район, ул. Речная, 12',
    geo: { lat: 55.6973, lng: 37.5817 },
    volunteersNeeded: 15,
    volunteersResponding: 8,
    skills: ['Логистика', 'Доставка помощи', 'Координация', 'Первая помощь'],
    volunteers: [
      { id: 'v1', name: 'Алексей Н.', avatar: 'https://ui-avatars.com/api/?name=Алексей+Н&background=10b981&color=fff', status: 'ACCEPTED' },
      { id: 'v2', name: 'Мария К.', avatar: 'https://ui-avatars.com/api/?name=Мария+К&background=10b981&color=fff', status: 'ACCEPTED' },
      { id: 'v3', name: 'Иван П.', avatar: 'https://ui-avatars.com/api/?name=Иван+П&background=10b981&color=fff', status: 'ACCEPTED' },
      { id: 'v4', name: 'Дмитрий В.', avatar: 'https://ui-avatars.com/api/?name=Дмитрий+В&background=6366f1&color=fff', status: 'PENDING' },
    ],
    createdAt: minutesAgo(23),
    updatedAt: minutesAgo(5),
    status: 'ACTIVE',
  },
  {
    id: 'search-coordination',
    title: 'Координация поиска в лесопарке',
    description:
      'Волонтёрский штаб собирает людей для информационной поддержки и маршрутизации поисковых групп. Все действия проходят через координаторов.',
    severity: 'CRITICAL',
    organization: 'Поисковый отряд Добро',
    organizationId: 'org_search',
    location: 'Лесопарк Битца, Москва',
    geo: { lat: 55.6131, lng: 37.5797 },
    volunteersNeeded: 30,
    volunteersResponding: 22,
    skills: ['Координация', 'Работа со списками', 'Телефонная поддержка', 'Навигация'],
    volunteers: [
      { id: 'v5', name: 'Елена Р.', avatar: 'https://ui-avatars.com/api/?name=Елена+Р&background=f59e0b&color=fff', status: 'ACCEPTED' },
      { id: 'v6', name: 'Павел С.', avatar: 'https://ui-avatars.com/api/?name=Павел+С&background=0ea5e9&color=fff', status: 'ACCEPTED' },
      { id: 'v7', name: 'Ольга М.', avatar: 'https://ui-avatars.com/api/?name=Ольга+М&background=8b5cf6&color=fff', status: 'PENDING' },
    ],
    createdAt: minutesAgo(45),
    updatedAt: minutesAgo(10),
    status: 'ACTIVE',
  },
  {
    id: 'shelter-fire',
    title: 'Помощь приюту после пожара',
    description:
      'Приют временно перевёл животных в безопасное помещение. Нужна помощь с перевозкой кормов, учётом вещей и временным размещением.',
    severity: 'HIGH',
    organization: 'Фонд помощи животным',
    organizationId: 'org_animals',
    location: 'ул. Парковая, 5, Москва',
    geo: { lat: 55.7558, lng: 37.7173 },
    volunteersNeeded: 10,
    volunteersResponding: 4,
    skills: ['Уход за животными', 'Логистика', 'Сортировка', 'Фотофиксация'],
    volunteers: [
      { id: 'v8', name: 'Алиса С.', avatar: 'https://ui-avatars.com/api/?name=Алиса+С&background=22c55e&color=fff', status: 'ACCEPTED' },
      { id: 'v9', name: 'Никита Г.', avatar: 'https://ui-avatars.com/api/?name=Никита+Г&background=0f172a&color=fff', status: 'ACCEPTED' },
    ],
    createdAt: minutesAgo(120),
    updatedAt: minutesAgo(30),
    status: 'ACTIVE',
  },
  {
    id: 'storm-relief',
    title: 'Сбор помощи после урагана',
    description:
      'Пункт выдачи принимает вещи первой необходимости. Нужны волонтёры для сортировки, упаковки и спокойной навигации посетителей.',
    severity: 'MEDIUM',
    organization: 'Тепло рядом',
    organizationId: 'org_warmth',
    location: 'Склад, пр. Победы, 88',
    geo: { lat: 55.7799, lng: 37.6236 },
    volunteersNeeded: 20,
    volunteersResponding: 18,
    skills: ['Сортировка', 'Упаковка', 'Работа с людьми', 'Складской учёт'],
    volunteers: [
      { id: 'v10', name: 'Тимур В.', avatar: 'https://ui-avatars.com/api/?name=Тимур+В&background=14b8a6&color=fff', status: 'ACCEPTED' },
      { id: 'v11', name: 'Анна П.', avatar: 'https://ui-avatars.com/api/?name=Анна+П&background=ec4899&color=fff', status: 'ACCEPTED' },
      { id: 'v12', name: 'Руслан А.', avatar: 'https://ui-avatars.com/api/?name=Руслан+А&background=64748b&color=fff', status: 'PENDING' },
    ],
    createdAt: minutesAgo(300),
    updatedAt: minutesAgo(180),
    status: 'ACTIVE',
  },
];

export function getDemoCrisisById(id?: string): Crisis {
  return DEMO_CRISES.find((crisis) => crisis.id === id) ?? DEMO_CRISES[0];
}

export function findDemoCrisisById(id?: string): Crisis | undefined {
  return DEMO_CRISES.find((crisis) => crisis.id === id);
}
