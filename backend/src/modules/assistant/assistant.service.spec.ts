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

  const moscowAnimal = {
    id: 'opp-moscow-animal',
    title: 'Помощь животным в Москве',
    description: 'Помощь приюту и выгул собак',
    category: 'animals',
    location: 'Москва, приют',
    date: '2026-05-10',
    organizationName: 'Animal Fund',
    organization: { name: 'Animal Fund' },
  };

  const kazanAnimal = {
    id: 'opp-kazan-animal',
    title: 'Выгул собак перед выставкой',
    description: 'Помощь приюту в Казани',
    category: 'animals',
    location: 'Казань, парк Горького',
    date: '2026-05-11',
    organizationName: 'Animal Fund',
    organization: { name: 'Animal Fund' },
  };

  const childProject = {
    id: 'opp-child',
    title: 'Кружок чтения для детей',
    description: 'Помощь детям и наставничество',
    category: 'children',
    location: 'Москва, семейный центр',
    date: '2026-05-12',
    organizationName: 'Добрый город',
    organization: { name: 'Добрый город' },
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

  it('keeps assistant context in Moscow when Moscow is explicitly requested', async () => {
    prisma.opportunity.findMany.mockResolvedValue([moscowAnimal]);
    ml.embedTexts.mockResolvedValue([Array(768).fill(0.1)]);
    prisma.$queryRawUnsafe.mockResolvedValue([moscowAnimal]);
    ml.ragChat.mockResolvedValue({
      answer: 'Подойдут проекты в Москве.',
      method: 'rule_based_fallback',
      referenced_opportunity_ids: ['opp-moscow-animal'],
      context_count: 1,
    });

    const result = await service.chat('user-1', 'Хочу помочь животным в Москве');

    expect(prisma.opportunity.findMany.mock.calls[0][0].where.location).toEqual(
      expect.objectContaining({ contains: 'Москва' }),
    );
    expect(prisma.$queryRawUnsafe.mock.calls[0]).toContain('%Москва%');
    expect(ml.ragChat.mock.calls[0][0].context_items).toEqual([
      expect.objectContaining({
        id: 'opp-moscow-animal',
        category: 'Животные',
        city: 'Москва, приют',
      }),
    ]);
    expect(JSON.stringify(ml.ragChat.mock.calls[0][0].context_items)).not.toContain('Казань');
    expect(result.referencedOpportunityIds).toEqual(['opp-moscow-animal']);
    expect(result.opportunities[0].location).toContain('Москва');
  });

  it('allows Kazan opportunities when Kazan is explicitly requested', async () => {
    prisma.opportunity.findMany.mockResolvedValue([kazanAnimal]);
    ml.embedTexts.mockResolvedValue([Array(768).fill(0.1)]);
    prisma.$queryRawUnsafe.mockResolvedValue([kazanAnimal]);
    ml.ragChat.mockResolvedValue({
      answer: 'Подойдут проекты в Казани.',
      method: 'rule_based_fallback',
      referenced_opportunity_ids: ['opp-kazan-animal'],
      context_count: 1,
    });

    const result = await service.chat('user-1', 'Хочу помочь животным в Казани');

    expect(prisma.opportunity.findMany.mock.calls[0][0].where.location).toEqual(
      expect.objectContaining({ contains: 'Казань' }),
    );
    expect(result.referencedOpportunityIds).toEqual(['opp-kazan-animal']);
    expect(result.opportunities[0].location).toContain('Казань');
  });

  it('preserves broad retrieval when no city is requested', async () => {
    ml.embedTexts.mockResolvedValue(null);
    prisma.opportunity.findMany.mockResolvedValue([childProject]);
    ml.ragChat.mockResolvedValue({
      answer: 'Подойдёт кружок чтения.',
      method: 'rag',
      referenced_opportunity_ids: ['opp-child'],
      context_count: 1,
    });

    const result = await service.chat('user-1', 'Хочу помогать детям');

    expect(prisma.opportunity.findMany.mock.calls[0][0].where.location).toBeUndefined();
    expect(result.method).toBe('rag');
    expect(result.referencedOpportunityIds).toEqual(['opp-child']);
  });

  it('does not return another city when requested city has no matching opportunities', async () => {
    prisma.opportunity.findMany.mockResolvedValue([]);

    const result = await service.chat('user-1', 'Хочу помочь животным в Москве');

    expect(ml.embedTexts).not.toHaveBeenCalled();
    expect(ml.ragChat).not.toHaveBeenCalled();
    expect(result.method).toBe('rule_based_fallback');
    expect(result.answer).toContain('В Москве я не нашёл');
    expect(result.referencedOpportunityIds).toEqual([]);
    expect(result.opportunities).toEqual([]);
  });

  it('builds assistant context without user PII', async () => {
    ml.embedTexts.mockResolvedValue([Array(768).fill(0.1)]);
    prisma.$queryRawUnsafe.mockResolvedValue([kazanAnimal]);
    prisma.opportunity.findMany.mockResolvedValue([]);
    ml.ragChat.mockResolvedValue({
      answer: 'Use shelter help.',
      method: 'rag',
      referenced_opportunity_ids: ['opp-kazan-animal'],
      context_count: 1,
    });

    await service.chat('user-1', 'animals');

    const payload = ml.ragChat.mock.calls[0][0];
    expect(payload).not.toHaveProperty('userId');
    expect(payload).not.toHaveProperty('userContext');
    expect(payload.context_items[0]).toEqual(
      expect.objectContaining({
        id: 'opp-kazan-animal',
        title: 'Выгул собак перед выставкой',
        category: 'Животные',
      }),
    );
    expect(JSON.stringify(payload.context_items)).not.toContain('email');
    expect(JSON.stringify(payload.context_items)).not.toContain('phone');
  });
});
