import { AssistantService } from './assistant.service';
import {
  extractAssistantQueryIntent,
  mergeAssistantQueryIntentWithHistory,
  opportunityMatchesAssistantIntent,
} from './assistant-query-intent';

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

  const spbChildProject = {
    id: 'opp-spb-child',
    title: 'Наставничество подростков в Санкт-Петербурге',
    description: 'Помощь школьникам с уроками и профориентацией',
    category: 'children',
    location: 'Санкт-Петербург, молодежный центр',
    date: '2026-05-16',
    organizationName: 'Наставники будущего',
    organization: { name: 'Наставники будущего' },
  };

  const educationProject = {
    id: 'opp-education',
    title: 'Карьерные встречи для школьников',
    description: 'Наставники помогают ученикам с уроками и профориентацией',
    category: 'education',
    location: 'Москва, школа проектов',
    date: '2026-05-12',
    organizationName: 'Наставники будущего',
    organization: { name: 'Наставники будущего' },
  };

  const ecologyProject = {
    id: 'opp-ecology',
    title: 'Восстановление городского сада',
    description: 'Высадка растений и помощь городскому парку',
    category: 'ecology',
    location: 'Москва, парк',
    date: '2026-05-12',
    organizationName: 'Зелёная инициатива',
    organization: { name: 'Зелёная инициатива' },
  };

  const ecologyWeekendProject = {
    id: 'opp-ecology-weekend',
    title: 'Субботник у озера',
    description: 'Экологическая акция на выходных',
    category: 'ecology',
    location: 'Москва, городской парк',
    date: '2026-05-16',
    organizationName: 'Зелёная инициатива',
    organization: { name: 'Зелёная инициатива' },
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

  it('returns children and education context for schoolchildren queries without clarification', async () => {
    prisma.opportunity.findMany.mockResolvedValue([childProject, educationProject, moscowAnimal, ecologyProject]);
    ml.embedTexts.mockResolvedValue(null);
    ml.ragChat.mockResolvedValue({
      answer: 'Подойдут проекты для школьников и наставничества.',
      method: 'rag',
      referenced_opportunity_ids: ['opp-education', 'opp-child'],
      context_count: 2,
    });

    const result = await service.chat('user-1', 'помочь школьникам');

    const where = JSON.stringify(prisma.opportunity.findMany.mock.calls[0][0].where);
    expect(where).toContain('children');
    expect(where).toContain('education');
    expect(ml.ragChat).toHaveBeenCalled();
    expect(result.method).toBe('rag');
    expect(result.answer).not.toContain('Уточните');
    expect(result.referencedOpportunityIds).toEqual(['opp-education', 'opp-child']);
    expect(result.opportunities.map((opp) => opp.category)).toEqual(['Образование', 'Дети']);
    expect(JSON.stringify(ml.ragChat.mock.calls[0][0].context_items)).not.toContain('Животные');
    expect(JSON.stringify(ml.ragChat.mock.calls[0][0].context_items)).not.toContain('Экология');
  });

  it('keeps the previous children topic when the user clarifies the city', async () => {
    prisma.opportunity.findMany.mockResolvedValue([spbChildProject, ecologyProject, childProject]);
    ml.embedTexts.mockResolvedValue(null);
    ml.ragChat.mockResolvedValue({
      answer: 'В Санкт-Петербурге подойдут детские проекты.',
      method: 'rag',
      referenced_opportunity_ids: ['opp-spb-child'],
      context_count: 1,
    });

    const result = await service.chat('user-1', 'проекты в Санкт-Петербурге', [
      { role: 'user', content: 'помочь детям' },
      { role: 'assistant', content: 'В каком городе вы хотите искать проекты?' },
    ]);

    const where = JSON.stringify(prisma.opportunity.findMany.mock.calls[0][0].where);
    expect(where).toContain('children');
    expect(where).toContain('education');
    expect(where).toContain('Санкт-Петербург');
    expect(result.referencedOpportunityIds).toEqual(['opp-spb-child']);
    expect(result.opportunities[0]).toEqual(expect.objectContaining({
      category: 'Дети',
      location: expect.stringContaining('Санкт-Петербург'),
    }));
    expect(JSON.stringify(ml.ragChat.mock.calls[0][0].context_items)).not.toContain('Экология');
  });

  it('prefers the current client conversation history over stale Redis history', async () => {
    const redis = {
      isEnabled: true,
      get: jest.fn().mockResolvedValue(JSON.stringify([{ role: 'user', content: 'экология' }])),
      setex: jest.fn().mockResolvedValue(undefined),
    };
    const serviceWithRedis = new AssistantService(redis as never, prisma as never, ml as never);

    prisma.opportunity.findMany.mockResolvedValue([spbChildProject, ecologyProject]);
    ml.embedTexts.mockResolvedValue(null);
    ml.ragChat.mockResolvedValue({
      answer: 'В Санкт-Петербурге подойдут детские проекты.',
      method: 'rag',
      referenced_opportunity_ids: ['opp-spb-child'],
      context_count: 1,
    });

    const result = await serviceWithRedis.chat('user-1', 'проекты в Санкт-Петербурге', [
      { role: 'user', content: 'помочь детям' },
      { role: 'assistant', content: 'В каком городе вы хотите искать проекты?' },
    ]);

    const where = JSON.stringify(prisma.opportunity.findMany.mock.calls[0][0].where);
    expect(where).toContain('children');
    expect(where).not.toContain('ecology');
    expect(result.referencedOpportunityIds).toEqual(['opp-spb-child']);
  });

  it('keeps the previous ecology topic when the user asks for weekend options', async () => {
    prisma.opportunity.findMany.mockResolvedValue([ecologyWeekendProject, educationProject]);
    ml.embedTexts.mockResolvedValue(null);
    ml.ragChat.mockResolvedValue({
      answer: 'На выходных подойдёт экологический субботник.',
      method: 'rag',
      referenced_opportunity_ids: ['opp-ecology-weekend'],
      context_count: 1,
    });

    const result = await service.chat('user-1', 'Найти на выходных', [
      { role: 'user', content: 'экология' },
      { role: 'assistant', content: 'Нашёл экологические проекты.' },
    ]);

    const where = JSON.stringify(prisma.opportunity.findMany.mock.calls[0][0].where);
    expect(where).toContain('ecology');
    expect(result.referencedOpportunityIds).toEqual(['opp-ecology-weekend']);
    expect(result.opportunities[0].category).toBe('Экология');
    expect(JSON.stringify(ml.ragChat.mock.calls[0][0].context_items)).not.toContain('Образование');
  });

  it('does not reuse the previous topic when the new message has an explicit category', async () => {
    prisma.opportunity.findMany.mockResolvedValue([ecologyProject]);
    ml.embedTexts.mockResolvedValue(null);
    ml.ragChat.mockResolvedValue({
      answer: 'Подойдут экологические проекты.',
      method: 'rag',
      referenced_opportunity_ids: ['opp-ecology'],
      context_count: 1,
    });

    const result = await service.chat('user-1', 'экология', [
      { role: 'user', content: 'помочь детям' },
      { role: 'assistant', content: 'Нашёл детские проекты.' },
    ]);

    const where = JSON.stringify(prisma.opportunity.findMany.mock.calls[0][0].where);
    expect(where).toContain('ecology');
    expect(where).not.toContain('children');
    expect(result.referencedOpportunityIds).toEqual(['opp-ecology']);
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

describe('mergeAssistantQueryIntentWithHistory', () => {
  it.each([
    [
      'помочь детям',
      'Санкт-Петербург',
      ['children'],
      'Санкт-Петербург',
      null,
    ],
    [
      'проекты в Санкт-Петербурге',
      'экология',
      ['ecology'],
      'Санкт-Петербург',
      null,
    ],
    [
      'проекты в Санкт-Петербурге',
      'Найти на выходных',
      [],
      'Санкт-Петербург',
      'weekend',
    ],
    [
      'экология',
      'на выходных',
      ['ecology'],
      null,
      'weekend',
    ],
    [
      'помочь животным',
      'Москва',
      ['animals'],
      'Москва',
      null,
    ],
  ])('merges previous topic "%s" with clarification "%s"', (previous, message, expectedCategories, expectedCity, expectedFormat) => {
    const intent = extractAssistantQueryIntent(message);
    const merged = mergeAssistantQueryIntentWithHistory(message, intent, [
      { role: 'user', content: previous },
    ]);

    expect(merged.mergedFromHistory).toBe(true);
    expectedCategories.forEach((category) => {
      expect(merged.intent.requestedCategories).toContain(category);
    });
    expect(merged.intent.requestedCity).toBe(expectedCity);
    expect(merged.intent.requestedFormat).toBe(expectedFormat);
    expect(merged.intent.isWeakQuery).toBe(false);
  });

  it('keeps city through a topic change and a later format clarification', () => {
    const intent = extractAssistantQueryIntent('Найти на выходных');
    const merged = mergeAssistantQueryIntentWithHistory('Найти на выходных', intent, [
      { role: 'user', content: 'проекты в Санкт-Петербурге' },
      { role: 'assistant', content: 'Нашёл проекты в Санкт-Петербурге.' },
      { role: 'user', content: 'экология' },
    ]);

    expect(merged.mergedFromHistory).toBe(true);
    expect(merged.intent.requestedCategories).toContain('ecology');
    expect(merged.intent.requestedCity).toBe('Санкт-Петербург');
    expect(merged.intent.requestedFormat).toBe('weekend');
    expect(merged.message).toContain('Санкт-Петербург');
    expect(merged.message).not.toContain('Москва');
  });

  it('switches city slots without falling back to the old city', () => {
    const intent = extractAssistantQueryIntent('Санкт-Петербург');
    const merged = mergeAssistantQueryIntentWithHistory('Санкт-Петербург', intent, [
      { role: 'user', content: 'спорт' },
      { role: 'user', content: 'Казань' },
      { role: 'user', content: 'Найти на выходных' },
    ]);

    expect(merged.mergedFromHistory).toBe(true);
    expect(merged.intent.requestedCategories).toContain('sport');
    expect(merged.intent.requestedCity).toBe('Санкт-Петербург');
    expect(merged.message).not.toContain('Казань');
  });

  it.each([
    ['спорт в Санкт-Петербурге', 'Екатеринбург', 'Екатеринбург', 'Санкт-Петербург'],
    ['спорт в Москве', 'Новосибирск', 'Новосибирск', 'Москва'],
  ])('replaces previous city for "%s" -> "%s"', (previous, message, expectedCity, staleCity) => {
    const intent = extractAssistantQueryIntent(message);
    const merged = mergeAssistantQueryIntentWithHistory(message, intent, [
      { role: 'user', content: previous },
    ]);

    expect(merged.mergedFromHistory).toBe(true);
    expect(merged.intent.requestedCategories).toContain('sport');
    expect(merged.intent.requestedCity).toBe(expectedCity);
    expect(merged.message).not.toContain(staleCity);
  });

  it('keeps a new explicit topic instead of merging the previous one', () => {
    const intent = extractAssistantQueryIntent('экология');
    const merged = mergeAssistantQueryIntentWithHistory('экология', intent, [
      { role: 'user', content: 'помочь детям' },
    ]);

    expect(merged.mergedFromHistory).toBe(false);
    expect(merged.intent.requestedCategories).toContain('ecology');
    expect(merged.intent.requestedCategories).not.toContain('children');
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

  it.each([
    ['помочь школьникам', ['children', 'education']],
    ['хочу помогать школьникам', ['children', 'education']],
    ['помочь ученикам с уроками', ['children', 'education']],
    ['наставничество для подростков', ['children', 'education']],
    ['помочь детям', ['children']],
  ])('understands school and mentoring query "%s"', (message, expectedCategories) => {
    const intent = extractAssistantQueryIntent(message);

    expect(intent.isWeakQuery).toBe(false);
    expectedCategories.forEach((category) => {
      expect(intent.requestedCategories).toContain(category);
    });
  });
});
