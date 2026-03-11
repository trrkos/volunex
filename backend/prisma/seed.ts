import { PrismaClient, UserRole, UserStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const DEFAULT_CATEGORIES = [
  'ecology',
  'education',
  'culture',
  'health',
  'social',
  'sport',
  'animals',
  'elderly',
  'children',
];

const DEFAULT_MODERATION_SETTINGS = {
  slaHours: 24,
  reportReasons: [
    'spam',
    'offensive',
    'misleading',
    'other',
  ],
  resolveReasons: [
    'no_violation',
    'content_removed',
    'user_warned',
    'other',
  ],
  rejectReasons: [
    'invalid_report',
    'duplicate',
    'other',
  ],
  noteTemplates: [
    'default_resolve',
    'default_reject',
    'warning',
  ],
};

/** Учётки whitelist по ролям: сложные пароли по умолчанию. См. deploy/WHITELIST.md */
const SEED_USERS: { email: string; password: string; name: string; role: UserRole }[] = [
  { email: 'admin@volunex.local', password: 'AdminVolunex2026!', name: 'Test Admin', role: UserRole.ADMIN },
  { email: 'moderator@volunex.local', password: 'VolunexMod2026!', name: 'Test Moderator', role: UserRole.MODERATOR },
  { email: 'organizer@volunex.local', password: 'VolunexOrg2026!', name: 'Test Organizer', role: UserRole.ORGANIZER },
  { email: 'volunteer@volunex.local', password: 'VolunexVol2026!', name: 'Test Volunteer', role: UserRole.VOLUNTEER },
];
const SALT_ROUNDS = 10;

async function main() {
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
    console.log('PlatformSettings already exists, skipping');
  }

  for (const { email, password, name, role } of SEED_USERS) {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (!existing) {
      const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
      await prisma.user.create({
        data: { email, passwordHash, name, role, status: UserStatus.ACTIVE },
      });
      console.log(`Created ${role}: ${email} / ${password}`);
    } else {
      await prisma.user.update({
        where: { email },
        data: { role, status: UserStatus.ACTIVE, name },
      });
      console.log(`Updated existing ${email} to role ${role}`);
    }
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

  for (const badge of BADGES) {
    await prisma.badge.upsert({
      where: { id: badge.id },
      create: badge,
      update: { name: badge.name, description: badge.description, emoji: badge.emoji, color: badge.color, category: badge.category },
    });
  }
  console.log(`Seeded ${BADGES.length} badges`);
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
