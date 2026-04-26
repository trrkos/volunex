import { PrismaClient } from '@prisma/client';

function resolveDatabaseUrl(): string {
  if (process.env.VOLUNEX_DEMO_DATABASE_URL) return process.env.VOLUNEX_DEMO_DATABASE_URL;

  const configuredUrl = process.env.DATABASE_URL;
  const isContainerUrl = configuredUrl?.includes('@postgres:') || configuredUrl?.includes('@db:');
  if (configuredUrl && isContainerUrl) return configuredUrl;

  const password = process.env.POSTGRES_PASSWORD ?? 'volunex_dev';
  return `postgresql://volunex:${password}@localhost:5432/volunex`;
}

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: resolveDatabaseUrl(),
    },
  },
});

const E2E_OPPORTUNITY_TITLE_PREFIXES = ['E2E Test Opportunity'];
const DEFAULT_E2E_VOLUNTEER_EMAIL = 'volunteer@volunex.local';

function splitCsv(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

async function deleteConversationsForApplications(applicationIds: string[]): Promise<number> {
  if (applicationIds.length === 0) return 0;

  const conversations = await prisma.conversation.findMany({
    where: { applicationId: { in: applicationIds } },
    select: { id: true },
  });
  const conversationIds = conversations.map((conversation) => conversation.id);
  if (conversationIds.length === 0) return 0;

  const { count } = await prisma.conversation.deleteMany({
    where: { id: { in: conversationIds } },
  });
  return count;
}

async function cleanupE2EOpportunities(): Promise<{
  opportunities: number;
  applications: number;
  conversations: number;
  hourEntries: number;
  reviews: number;
  groupApplications: number;
}> {
  const opportunities = await prisma.opportunity.findMany({
    where: {
      OR: E2E_OPPORTUNITY_TITLE_PREFIXES.map((prefix) => ({
        title: { startsWith: prefix },
      })),
    },
    select: { id: true },
  });
  const opportunityIds = opportunities.map((opportunity) => opportunity.id);
  if (opportunityIds.length === 0) {
    return { opportunities: 0, applications: 0, conversations: 0, hourEntries: 0, reviews: 0, groupApplications: 0 };
  }

  const applications = await prisma.application.findMany({
    where: { opportunityId: { in: opportunityIds } },
    select: { id: true },
  });
  const applicationIds = applications.map((application) => application.id);

  const conversations = await deleteConversationsForApplications(applicationIds);
  const { count: groupApplications } = await prisma.groupApplication.deleteMany({
    where: { opportunityId: { in: opportunityIds } },
  });
  const { count: reviews } = await prisma.review.deleteMany({
    where: { opportunityId: { in: opportunityIds } },
  });
  const { count: hourEntries } = await prisma.hourEntry.deleteMany({
    where: { opportunityId: { in: opportunityIds } },
  });
  const { count: deletedApplications } = await prisma.application.deleteMany({
    where: { opportunityId: { in: opportunityIds } },
  });
  const { count: deletedOpportunities } = await prisma.opportunity.deleteMany({
    where: { id: { in: opportunityIds } },
  });

  return {
    opportunities: deletedOpportunities,
    applications: deletedApplications,
    conversations,
    hourEntries,
    reviews,
    groupApplications,
  };
}

async function cleanupE2EVolunteerApplications(): Promise<{ applications: number; conversations: number }> {
  const opportunityIds = splitCsv(process.env.VOLUNEX_E2E_CLEANUP_APPLICATION_OPPORTUNITY_IDS);
  if (opportunityIds.length === 0) return { applications: 0, conversations: 0 };

  const volunteerEmail = process.env.VOLUNEX_E2E_CLEANUP_VOLUNTEER_EMAIL ?? DEFAULT_E2E_VOLUNTEER_EMAIL;
  const volunteer = await prisma.user.findUnique({
    where: { email: volunteerEmail },
    select: { id: true },
  });
  if (!volunteer) return { applications: 0, conversations: 0 };

  const applications = await prisma.application.findMany({
    where: {
      volunteerId: volunteer.id,
      opportunityId: { in: opportunityIds },
    },
    select: { id: true },
  });
  const applicationIds = applications.map((application) => application.id);
  if (applicationIds.length === 0) return { applications: 0, conversations: 0 };

  const conversations = await deleteConversationsForApplications(applicationIds);
  const { count: deletedApplications } = await prisma.application.deleteMany({
    where: { id: { in: applicationIds } },
  });

  return { applications: deletedApplications, conversations };
}

async function main(): Promise<void> {
  const opportunities = await cleanupE2EOpportunities();
  const volunteerApplications = await cleanupE2EVolunteerApplications();

  console.log(
    JSON.stringify({
      removed: {
        e2eOpportunities: opportunities,
        e2eVolunteerApplications: volunteerApplications,
      },
    })
  );
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Demo artifact cleanup failed: ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
