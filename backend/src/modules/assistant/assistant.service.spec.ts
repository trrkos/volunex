import { AssistantService } from './assistant.service';
import { extractAssistantQueryIntent, opportunityMatchesAssistantIntent } from './assistant-query-intent';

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

  const elderlyProject = {
    id: 'opp-elderly',
    title: 'Звонки одиноким пожилым людям',
    description: 'Помощь пенсионерам и сопровождение пожилых',
    category: 'elderly',
    location: 'Москва, районный центр',
    date: '2026-05-13',
    organizationName: 'Серебряный город',
    organization: { name: 'Серебряный город' },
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

    expect(JSON.stringify(prisma.opportunity.findMany.mock.calls[0][0].where)).toContain('Москва');
    expect(JSON.stringify(prisma.opportunity.findMany.mock.calls[0][0].where)).toContain('animals');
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

    expect(JSON.stringify(prisma.opportunity.findMany.mock.calls[0][0].where)).toContain('Казань');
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

    const result = await service.chat('user-1', 'Корпоративное волонтерство для команды');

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
    expect(result.answer).toContain('В Москве по теме «Животные» я не нашёл');
    expect(result.answer).not.toContain('animals');
    expect(result.referencedOpportunityIds).toEqual([]);
    expect(result.opportunities).toEqual([]);
  });

  it('returns matching category from any city when no city is requested', async () => {
    prisma.opportunity.findMany.mockResolvedValue([kazanAnimal]);
    ml.embedTexts.mockResolvedValue(null);
    ml.ragChat.mockResolvedValue({
      answer: 'Подойдет помощь приюту.',
      method: 'rag',
      referenced_opportunity_ids: ['opp-kazan-animal'],
      context_count: 1,
    });

    const result = await service.chat('user-1', 'помочь собакам');

    const where = JSON.stringify(prisma.opportunity.findMany.mock.calls[0][0].where);
    expect(where).not.toContain('Москва');
    expect(where).toContain('animals');
    expect(result.referencedOpportunityIds).toEqual(['opp-kazan-animal']);
    expect(result.opportunities[0].location).toContain('Казань');
  });

  it('does not return animals for an elderly query when elderly matches exist', async () => {
    prisma.opportunity.findMany.mockResolvedValue([elderlyProject]);
    ml.embedTexts.mockResolvedValue(null);
    ml.ragChat.mockResolvedValue({
      answer: 'Подойдут проекты для пожилых людей.',
      method: 'rag',
      referenced_opportunity_ids: ['opp-elderly'],
      context_count: 1,
    });

    const result = await service.chat('user-1', 'помочь пенсионерам');

    const where = JSON.stringify(prisma.opportunity.findMany.mock.calls[0][0].where);
    expect(where).toContain('elderly');
    expect(result.referencedOpportunityIds).toEqual(['opp-elderly']);
    expect(result.opportunities[0].category).toBe('Пожилые');
    expect(JSON.stringify(result.opportunities)).not.toContain('animals');
  });

  it('asks for clarification on weak queries without returning random cards', async () => {
    const result = await service.chat('user-1', 'что то');

    expect(prisma.opportunity.findMany).not.toHaveBeenCalled();
    expect(ml.embedTexts).not.toHaveBeenCalled();
    expect(ml.ragChat).not.toHaveBeenCalled();
    expect(result.method).toBe('rule_based_fallback');
    expect(result.answer).toContain('Уточните');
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

    await service.chat('user-1', 'animal shelter volunteering');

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

describe('opportunityMatchesAssistantIntent', () => {
  it('treats Saturday and Sunday opportunity dates as weekend format matches', () => {
    const intent = {
      requestedCity: null,
      requestedCategories: [],
      requestedFormat: 'weekend' as const,
      isWeakQuery: false,
    };

    expect(
      opportunityMatchesAssistantIntent(
        {
          title: 'Park cleanup',
          description: 'Outdoor volunteering',
          category: 'ecology',
          date: '2026-05-09',
        },
        intent,
      ),
    ).toBe(true);
    expect(
      opportunityMatchesAssistantIntent(
        {
          title: 'Weekday help',
          description: 'Office volunteering',
          category: 'social',
          date: '2026-05-11',
        },
        intent,
      ),
    ).toBe(false);
  });
});

describe('extractAssistantQueryIntent', () => {
  it.each([
    ['Хочу помочь животным в Москве', { requestedCity: 'Москва', category: 'animals', requestedFormat: null, isWeakQuery: false }],
    ['Хочу помочь животным в Казани', { requestedCity: 'Казань', category: 'animals', requestedFormat: null, isWeakQuery: false }],
    ['помочь пенсионерам', { requestedCity: null, category: 'elderly', requestedFormat: null, isWeakQuery: false }],
    ['помочь собакам', { requestedCity: null, category: 'animals', requestedFormat: null, isWeakQuery: false }],
    ['Есть что-то по экологии на выходных?', { requestedCity: null, category: 'ecology', requestedFormat: 'weekend', isWeakQuery: false }],
    ['Хочу онлайн-волонтёрство', { requestedCity: null, category: 'online', requestedFormat: 'online', isWeakQuery: false }],
    ['что то', { requestedCity: null, category: null, requestedFormat: null, isWeakQuery: true }],
    ['что-то', { requestedCity: null, category: null, requestedFormat: null, isWeakQuery: true }],
  ])('extracts intent for "%s"', (message, expected) => {
    const intent = extractAssistantQueryIntent(message);
    expect(intent.requestedCity).toBe(expected.requestedCity);
    expect(intent.requestedFormat).toBe(expected.requestedFormat);
    expect(intent.isWeakQuery).toBe(expected.isWeakQuery);
    if (expected.category) {
      expect(intent.requestedCategories).toContain(expected.category);
    } else {
      expect(intent.requestedCategories).toEqual([]);
    }
  });
});
