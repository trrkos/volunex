import { PrismaClient, UserRole, UserStatus, ApplicationStatus, OpportunityType, OrgMemberRole, HourEntryStatus, ReviewTargetType } from '@prisma/client';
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
    const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(name.replace(/\s+/, '+'))}&background=random&size=128`;
    if (!existing) {
      const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
      await prisma.user.create({
        data: { email, passwordHash, name, role, status: UserStatus.ACTIVE, avatar: avatarUrl },
      });
      console.log(`Created ${role}: ${email} / ${password}`);
    } else {
      await prisma.user.update({
        where: { email },
        data: { role, status: UserStatus.ACTIVE, name, avatar: avatarUrl },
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

  // ESG phase 2: seed companies and assign volunteer (and admin) to a company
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

  // Организации, вакансии, заявки, часы и отзывы для проверки интерфейса
  const organizer = await prisma.user.findUnique({ where: { email: 'organizer@volunex.local' } });
  const volunteer = await prisma.user.findUnique({ where: { email: 'volunteer@volunex.local' } });
  if (!organizer || !volunteer) {
    console.log('Skip demo data: organizer or volunteer not found');
    return;
  }

  const org1 = await prisma.organization.upsert({
    where: { id: 'seed-org-1' },
    create: {
      id: 'seed-org-1',
      name: 'Добровольцы Москвы',
      type: 'НКО',
      address: 'Москва, ул. Волонтёрская, 1',
      contactEmail: 'info@dobro-msk.ru',
      contactPhone: '+7 (495) 123-45-67',
    },
    update: { name: 'Добровольцы Москвы' },
  });

  const org2 = await prisma.organization.upsert({
    where: { id: 'seed-org-2' },
    create: {
      id: 'seed-org-2',
      name: 'Эко-центр Подмосковья',
      type: 'НКО',
      address: 'Подольск, эко-парк',
      contactEmail: 'eco@example.com',
    },
    update: { name: 'Эко-центр Подмосковья' },
  });

  await prisma.orgMember.upsert({
    where: {
      organizationId_userId: { organizationId: org1.id, userId: organizer.id },
    },
    create: {
      organizationId: org1.id,
      userId: organizer.id,
      role: OrgMemberRole.OWNER,
      addedAt: new Date(),
    },
    update: {},
  });
  await prisma.orgMember.upsert({
    where: {
      organizationId_userId: { organizationId: org2.id, userId: organizer.id },
    },
    create: {
      organizationId: org2.id,
      userId: organizer.id,
      role: OrgMemberRole.OWNER,
      addedAt: new Date(),
    },
    update: {},
  });

  const imageUrls = [
    'https://picsum.photos/seed/v1/800/500',
    'https://picsum.photos/seed/v2/800/500',
    'https://picsum.photos/seed/v3/800/500',
    'https://picsum.photos/seed/v4/800/500',
    'https://picsum.photos/seed/v5/800/500',
  ];

  const opportunitiesData: Array<{
    title: string;
    organizationId: string;
    organizationName: string;
    location: string;
    date: string;
    type: OpportunityType;
    description: string;
    category: string;
    spotsTotal: number;
    tags: string[];
    imageUrl: string;
  }> = [
    {
      title: 'Уборка парка Сокольники',
      organizationId: org1.id,
      organizationName: org1.name,
      location: 'Москва, парк Сокольники',
      date: new Date(Date.now() + 7 * 86400 * 1000).toISOString().slice(0, 10),
      type: OpportunityType.Event,
      description: 'Совместная уборка территории парка. Перчатки и мешки выдадим. Запись до пятницы.',
      category: 'ecology',
      spotsTotal: 20,
      tags: ['экология', 'парк', 'субботник'],
      imageUrl: imageUrls[0],
    },
    {
      title: 'Помощь в приюте для животных',
      organizationId: org1.id,
      organizationName: org1.name,
      location: 'Москва, приют «Дружок»',
      date: new Date(Date.now() + 14 * 86400 * 1000).toISOString().slice(0, 10),
      type: OpportunityType.Event,
      description: 'Выгул собак, кормление, уборка вольеров. Одежда по погоде.',
      category: 'animals',
      spotsTotal: 10,
      tags: ['животные', 'приют'],
      imageUrl: imageUrls[1],
    },
    {
      title: 'Онлайн-репетиторство для школьников',
      organizationId: org1.id,
      organizationName: org1.name,
      location: 'Удалённо',
      date: new Date(Date.now() + 3 * 86400 * 1000).toISOString().slice(0, 10),
      type: OpportunityType.Remote,
      description: 'Помощь с математикой и русским для учеников 5–9 класса. 1–2 часа в неделю.',
      category: 'education',
      spotsTotal: 5,
      tags: ['образование', 'удалённо'],
      imageUrl: imageUrls[2],
    },
    {
      title: 'Посадка деревьев в эко-парке',
      organizationId: org2.id,
      organizationName: org2.name,
      location: 'Подольск',
      date: new Date(Date.now() + 21 * 86400 * 1000).toISOString().slice(0, 10),
      type: OpportunityType.Event,
      description: 'Весенняя посадка саженцев. Инвентарь предоставляется.',
      category: 'ecology',
      spotsTotal: 30,
      tags: ['экология', 'деревья'],
      imageUrl: imageUrls[3],
    },
    {
      title: 'Долгосрочная помощь в соццентре',
      organizationId: org2.id,
      organizationName: org2.name,
      location: 'Подольск, Социальный центр',
      date: new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10),
      type: OpportunityType.LongTerm,
      description: 'Регулярная помощь пожилым: покупки, сопровождение. График по договорённости.',
      category: 'elderly',
      spotsTotal: 3,
      tags: ['пожилые', 'долгосрочно'],
      imageUrl: imageUrls[4],
    },
  ];

  const opportunityIds: string[] = [];
  for (let i = 0; i < opportunitiesData.length; i++) {
    const o = opportunitiesData[i];
    const opp = await prisma.opportunity.upsert({
      where: { id: `seed-opp-${i + 1}` },
      create: {
        id: `seed-opp-${i + 1}`,
        title: o.title,
        organizerId: organizer.id,
        organizationId: o.organizationId,
        organizationName: o.organizationName,
        location: o.location,
        date: o.date,
        type: o.type,
        description: o.description,
        imageUrl: o.imageUrl,
        category: o.category,
        spotsTotal: o.spotsTotal,
        tags: o.tags,
        isDraft: false,
      },
      update: {
        title: o.title,
        organizationId: o.organizationId,
        organizationName: o.organizationName,
        location: o.location,
        date: o.date,
        description: o.description,
        imageUrl: o.imageUrl,
        category: o.category,
        spotsTotal: o.spotsTotal,
        tags: o.tags,
      },
    });
    opportunityIds.push(opp.id);
  }

  for (let i = 0; i < Math.min(3, opportunityIds.length); i++) {
    const oppId = opportunityIds[i];
    await prisma.application.upsert({
      where: {
        opportunityId_volunteerId: { opportunityId: oppId, volunteerId: volunteer.id },
      },
      create: {
        opportunityId: oppId,
        volunteerId: volunteer.id,
        status: i === 0 ? ApplicationStatus.APPROVED : i === 1 ? ApplicationStatus.PENDING : ApplicationStatus.REJECTED,
        appliedDate: new Date(Date.now() - (i + 1) * 86400 * 1000),
      },
      update: { status: i === 0 ? ApplicationStatus.APPROVED : i === 1 ? ApplicationStatus.PENDING : ApplicationStatus.REJECTED },
    });
  }

  const firstOpp = await prisma.opportunity.findFirst({ where: { id: opportunityIds[0] } });
  if (firstOpp) {
    const now = new Date();
    await prisma.hourEntry.upsert({
      where: { id: 'seed-hour-1' },
      create: {
        id: 'seed-hour-1',
        volunteerId: volunteer.id,
        opportunityId: firstOpp.id,
        opportunityTitle: firstOpp.title,
        organizerId: organizer.id,
        date: new Date(Date.now() - 5 * 86400 * 1000),
        hours: 4,
        note: 'Уборка территории, вынос мусора.',
        status: HourEntryStatus.VERIFIED,
        createdAt: now,
        updatedAt: now,
      },
      update: { hours: 4, status: HourEntryStatus.VERIFIED },
    });
    await prisma.hourEntry.upsert({
      where: { id: 'seed-hour-2' },
      create: {
        id: 'seed-hour-2',
        volunteerId: volunteer.id,
        opportunityId: firstOpp.id,
        opportunityTitle: firstOpp.title,
        organizerId: organizer.id,
        date: new Date(Date.now() - 12 * 86400 * 1000),
        hours: 3,
        note: 'Участие в субботнике.',
        status: HourEntryStatus.VERIFIED,
        createdAt: now,
        updatedAt: now,
      },
      update: { hours: 3, status: HourEntryStatus.VERIFIED },
    });

    const reviewNow = new Date();
    const existing = await prisma.review.findFirst({
      where: { authorId: volunteer.id, opportunityId: firstOpp.id },
    });
    if (!existing) {
      await prisma.review.create({
        data: {
          authorId: volunteer.id,
          targetId: organizer.id,
          targetType: ReviewTargetType.USER,
          opportunityId: firstOpp.id,
          rating: 5,
          text: 'Всё прошло отлично, организаторы молодцы. Буду участвовать ещё.',
          createdAt: reviewNow,
          updatedAt: reviewNow,
        },
      });
    }
  }

  await prisma.user.update({
    where: { id: volunteer.id },
    data: {
      bio: 'Люблю природу и помогать людям. Готов к разным форматам волонтёрства.',
      city: 'Москва',
      skills: ['экология', 'работа с людьми', 'организация'],
    },
  });

  console.log('Demo data: organizations, opportunities, applications, hour entries, review created');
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
