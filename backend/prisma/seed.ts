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

const TEST_ADMIN_EMAIL = 'admin@volunex.local';
/** Сложный пароль по умолчанию; смени после первого входа. См. deploy/WHITELIST.md */
const TEST_ADMIN_PASSWORD = 'VolunexAdmin2026!';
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

  const existingAdmin = await prisma.user.findUnique({
    where: { email: TEST_ADMIN_EMAIL },
  });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(TEST_ADMIN_PASSWORD, SALT_ROUNDS);
    await prisma.user.create({
      data: {
        email: TEST_ADMIN_EMAIL,
        passwordHash,
        name: 'Test Admin',
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
      },
    });
    console.log(`Created test admin: ${TEST_ADMIN_EMAIL} / ${TEST_ADMIN_PASSWORD}`);
  } else {
    await prisma.user.update({
      where: { email: TEST_ADMIN_EMAIL },
      data: { role: UserRole.ADMIN, status: UserStatus.ACTIVE, name: 'Test Admin' },
    });
    console.log(`Updated existing admin ${TEST_ADMIN_EMAIL} to role ADMIN`);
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
