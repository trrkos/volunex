import { OpportunityType } from '@prisma/client';
import { OpportunitiesService } from './opportunities.service';

describe('OpportunitiesService.list', () => {
  let service: OpportunitiesService;
  let prisma: { opportunity: { findMany: jest.Mock } };

  const row = (index: number, patch: Partial<ReturnType<typeof baseRow>> = {}) => ({
    ...baseRow(index),
    ...patch,
  });

  beforeEach(() => {
    prisma = {
      opportunity: { findMany: jest.fn() },
    };
    service = new OpportunitiesService(
      prisma as never,
      { updateOpportunityEmbedding: jest.fn() } as never,
    );
  });

  it('returns the ordinary public catalog without assistant intent filtering or a four-card cap', async () => {
    prisma.opportunity.findMany.mockResolvedValue([
      row(1, { category: 'ecology' }),
      row(2, { category: 'children' }),
      row(3, { category: 'animals' }),
      row(4, { category: 'elderly' }),
      row(5, { category: 'health' }),
      row(6, { category: 'social' }),
    ]);

    const result = await service.list({ limit: 6 }, null);

    expect(result.items).toHaveLength(6);
    expect(prisma.opportunity.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isHidden: { not: true },
          isDraft: { not: true },
          isArchived: { not: true },
          isClosed: { not: true },
        }),
        take: 7,
      }),
    );
    expect(JSON.stringify(prisma.opportunity.findMany.mock.calls[0][0].where)).not.toContain('requestedCategories');
  });

  it('keeps ordinary category filtering scoped to the selected category', async () => {
    prisma.opportunity.findMany.mockResolvedValue([row(1, { category: 'animals' })]);

    await service.list({ limit: 20, category: 'animals' }, null);

    expect(prisma.opportunity.findMany.mock.calls[0][0].where).toEqual(
      expect.objectContaining({
        category: 'animals',
        isArchived: { not: true },
        isClosed: { not: true },
      }),
    );
  });

  it('keeps ordinary text search over catalog fields', async () => {
    prisma.opportunity.findMany.mockResolvedValue([row(1, { location: 'Казань, приют' })]);

    await service.list({ limit: 20, q: 'Казань' }, null);

    const where = JSON.stringify(prisma.opportunity.findMany.mock.calls[0][0].where);
    expect(where).toContain('Казань');
    expect(where).toContain('location');
  });

  it('searches by organization name for map and catalog queries', async () => {
    prisma.opportunity.findMany.mockResolvedValue([
      row(1, { organizationName: 'Зелёная инициатива' }),
    ]);

    await service.list({ limit: 20, q: 'Зеленая инициатива' }, null);

    const where = JSON.stringify(prisma.opportunity.findMany.mock.calls[0][0].where);
    expect(where).toContain('organizationName');
    expect(where).toContain('зеленая');
    expect(where).toContain('зелёная');
  });

  it('does not turn generic initiative wording into an empty exact search', async () => {
    prisma.opportunity.findMany.mockResolvedValue([row(1)]);

    await service.list({ limit: 20, q: 'инициатива' }, null);

    const where = JSON.stringify(prisma.opportunity.findMany.mock.calls[0][0].where);
    expect(where).not.toContain('инициатива');
  });

  it('requires both requested topic and city for structured catalog queries', async () => {
    prisma.opportunity.findMany.mockResolvedValue([
      row(1, { category: 'children', location: 'Санкт-Петербург, школьный центр' }),
    ]);

    await service.list({ limit: 20, q: 'помочь детям Санкт-Петербург' }, null);

    const where = JSON.stringify(prisma.opportunity.findMany.mock.calls[0][0].where);
    expect(where).toContain('children');
    expect(where).toContain('education');
    expect(where).toContain('Санкт-Петербург');
    expect(where).not.toContain('ecology');
  });
});

function baseRow(index: number) {
  return {
    id: `opp-${index}`,
    title: `Opportunity ${index}`,
    organizerId: 'organizer-1',
    organizationId: 'org-1',
    organizationName: 'Demo Org',
    organization: { name: 'Demo Org', isVerified: true, avgRating: 4.5, reviewCount: 10 },
    location: 'Москва',
    geoLat: null,
    geoLng: null,
    date: `2026-06-${String(index).padStart(2, '0')}`,
    type: OpportunityType.Event,
    description: 'Demo description',
    imageUrl: null,
    category: 'ecology',
    spotsTotal: 10,
    spotsFilled: 2,
    tags: [],
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    isArchived: false,
    archivedAt: null,
    isClosed: false,
    closedAt: null,
    isHidden: false,
    hiddenReason: null,
    hiddenAt: null,
    isDraft: false,
    formSchema: null,
  };
}
