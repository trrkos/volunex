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
