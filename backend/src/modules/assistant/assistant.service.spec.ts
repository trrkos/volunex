import { AssistantService } from './assistant.service';

describe('AssistantService', () => {
  let service: AssistantService;
  let prisma: {
    $queryRawUnsafe: jest.Mock;
    opportunity: { findMany: jest.Mock };
  };
  let ml: {
    embedTexts: jest.Mock;
    ragChat: jest.Mock;
  };

  const row = {
    id: 'opp-1',
    title: 'Shelter help',
    description: 'Walk dogs and sort supplies',
    category: 'animals',
    location: 'Moscow',
    date: '2026-05-10',
    organizationName: 'Animal Fund',
    organization: { name: 'Animal Fund' },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma = {
      $queryRawUnsafe: jest.fn(),
      opportunity: { findMany: jest.fn() },
    };
    ml = {
      embedTexts: jest.fn(),
      ragChat: jest.fn(),
    };
    service = new AssistantService(
      { isEnabled: false } as never,
      prisma as never,
      ml as never,
    );
  });

  it('builds assistant context without user PII', async () => {
    ml.embedTexts.mockResolvedValue([Array(768).fill(0.1)]);
    prisma.$queryRawUnsafe.mockResolvedValue([row]);
    prisma.opportunity.findMany.mockResolvedValue([]);
    ml.ragChat.mockResolvedValue({
      answer: 'Use Shelter help.',
      method: 'rag',
      referenced_opportunity_ids: ['opp-1'],
      context_count: 1,
    });

    await service.chat('user-1', 'animals in Moscow');

    const payload = ml.ragChat.mock.calls[0][0];
    expect(payload).not.toHaveProperty('userId');
    expect(payload).not.toHaveProperty('userContext');
    expect(payload.context_items[0]).toEqual(
      expect.objectContaining({
        id: 'opp-1',
        title: 'Shelter help',
        category: 'animals',
        city: 'Moscow',
      }),
    );
    expect(JSON.stringify(payload.context_items)).not.toContain('email');
    expect(JSON.stringify(payload.context_items)).not.toContain('phone');
  });

  it('falls back to text retrieval when embed fails', async () => {
    ml.embedTexts.mockRejectedValue(new Error('embed down'));
    prisma.opportunity.findMany.mockResolvedValue([row]);
    ml.ragChat.mockResolvedValue({
      answer: 'Use Shelter help.',
      method: 'rag',
      referenced_opportunity_ids: ['opp-1'],
      context_count: 1,
    });

    const result = await service.chat('user-1', 'animals in Moscow');

    expect(prisma.opportunity.findMany).toHaveBeenCalled();
    expect(result.method).toBe('rag');
    expect(result.referencedOpportunityIds).toEqual(['opp-1']);
  });

  it('returns local fallback when rag-chat fails', async () => {
    ml.embedTexts.mockResolvedValue(null);
    prisma.opportunity.findMany.mockResolvedValue([row]);
    ml.ragChat.mockResolvedValue(null);

    const result = await service.chat('user-1', 'animals in Moscow');

    expect(result.method).toBe('rule_based_fallback');
    expect(result.referencedOpportunityIds).toEqual(['opp-1']);
    expect(result.opportunities[0].title).toBe('Shelter help');
  });
});
