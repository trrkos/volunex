import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { RedisService } from '../redis/redis.service';
import { PrismaService } from '../prisma/prisma.service';
import { MlService } from '../ml/ml.service';
import { formatCategoryLabel, formatCategoryLabelLower } from '../../common/category-labels';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface AssistantContextItem {
  id: string;
  title: string;
  description: string;
  category: string;
  city: string;
  location: string;
  date: string;
  organizationName: string;
  detailPath: string;
}

interface AssistantOpportunityCard {
  id: string;
  title: string;
  description: string;
  category: string;
  city: string;
  location: string;
  date: string;
  organizationName: string;
  detailPath: string;
}

interface MlAssistantResponse {
  answer: string;
  method: 'rag' | 'rule_based_fallback';
  referenced_opportunity_ids: string[];
  context_count: number;
  llm_provider?: string | null;
}

interface AssistantResponse {
  answer: string;
  method: 'rag' | 'rule_based_fallback';
  referencedOpportunityIds: string[];
  opportunities: AssistantOpportunityCard[];
  contextCount: number;
  reply: string;
  intent: string;
  followUpSuggestions: string[];
}

type RawOpportunityRow = {
  id: string;
  title: string;
  description: string;
  category: string;
  location: string | null;
  date: string;
  organizationName: string | null;
};

type TextOpportunityRow = RawOpportunityRow & {
  tags: string[];
  organization?: { name: string } | null;
};

const HISTORY_KEY_PREFIX = 'assistant:';
const MAX_HISTORY = 20;
const HISTORY_TTL = 86400;
const RETRIEVAL_LIMIT = 8;
const EMBEDDING_DIMENSIONS = 768;

const CITY_LOCATIVE: Record<string, string> = {
  Москва: 'Москве',
  'Санкт-Петербург': 'Санкт-Петербурге',
  Казань: 'Казани',
  Екатеринбург: 'Екатеринбурге',
  Новосибирск: 'Новосибирске',
};

@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);

  constructor(
    private readonly redis: RedisService,
    private readonly prisma: PrismaService,
    private readonly ml: MlService,
  ) {}

  async chat(
    userId: string,
    message: string,
    clientHistory?: ChatMessage[],
  ): Promise<AssistantResponse> {
    const startedAt = Date.now();
    const normalizedMessage = this.validateMessage(message);
    const requestedCity = this.extractRequestedCity(normalizedMessage);
    const history = await this.getHistory(userId, clientHistory);
    const contextItems = await this.retrieveContextItems(normalizedMessage, requestedCity);

    const mlResult =
      contextItems.length > 0
        ? await this.ml.ragChat({
            message: normalizedMessage,
            context_items: contextItems.map((item) => this.toModelContextItem(item)),
            conversation_history: history,
          })
        : null;

    const result = this.toAssistantResponse(
      mlResult ?? this.localFallback(normalizedMessage, contextItems, requestedCity),
      contextItems,
    );

    await this.appendHistory(userId, [
      { role: 'user', content: normalizedMessage },
      { role: 'assistant', content: result.answer },
    ]);

    this.logger.log(
      `Assistant chat completed userId=${userId} method=${result.method} contextCount=${result.contextCount} latencyMs=${Date.now() - startedAt}`,
    );

    return result;
  }

  private validateMessage(message: string): string {
    const normalized = message.trim();
    if (normalized.length < 2) {
      throw new BadRequestException({ message: 'Message must be at least 2 characters', code: 'VALIDATION' });
    }
    if (normalized.length > 1000) {
      throw new BadRequestException({ message: 'Message must be at most 1000 characters', code: 'VALIDATION' });
    }
    return normalized;
  }

  private async retrieveContextItems(
    message: string,
    requestedCity: string | null,
  ): Promise<AssistantContextItem[]> {
    if (requestedCity) {
      const exact = await this.textFallbackSearch(message, RETRIEVAL_LIMIT, requestedCity);
      if (exact.length === 0) return [];

      try {
        const embeddings = await this.ml.embedTexts([message], 'query');
        const embedding = embeddings?.[0];
        if (!embedding) return exact;

        const semantic = await this.semanticSearch(embedding, RETRIEVAL_LIMIT, requestedCity);
        return this.mergeContextItems(exact, semantic).slice(0, RETRIEVAL_LIMIT);
      } catch (err) {
        this.logger.warn(
          `Assistant city semantic retrieval failed; using city text fallback (${err instanceof Error ? err.name : 'unknown'})`,
        );
        return exact;
      }
    }

    try {
      const embeddings = await this.ml.embedTexts([message], 'query');
      const embedding = embeddings?.[0];
      if (embedding) {
        const semantic = await this.semanticSearch(embedding, RETRIEVAL_LIMIT, requestedCity);
        if (semantic.length > 0) {
          const exact = await this.textFallbackSearch(message, RETRIEVAL_LIMIT, requestedCity);
          return this.mergeContextItems(exact, semantic).slice(0, RETRIEVAL_LIMIT);
        }
      }
    } catch (err) {
      this.logger.warn(
        `Assistant semantic retrieval failed; using text fallback (${err instanceof Error ? err.name : 'unknown'})`,
      );
    }

    return this.textFallbackSearch(message, RETRIEVAL_LIMIT, requestedCity);
  }

  private mergeContextItems(
    primary: AssistantContextItem[],
    secondary: AssistantContextItem[],
  ): AssistantContextItem[] {
    const seen = new Set<string>();
    const merged: AssistantContextItem[] = [];
    for (const item of [...primary, ...secondary]) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      merged.push(item);
    }
    return merged;
  }

  private async semanticSearch(
    embedding: number[],
    limit: number,
    requestedCity: string | null,
  ): Promise<AssistantContextItem[]> {
    if (embedding.length !== EMBEDDING_DIMENSIONS) {
      this.logger.warn(`Assistant query embedding has unexpected dimensions=${embedding.length}`);
      return [];
    }

    const cityClause = requestedCity ? 'AND o.location ILIKE $3' : '';
    const params = requestedCity
      ? [this.toVectorLiteral(embedding), limit, `%${requestedCity}%`]
      : [this.toVectorLiteral(embedding), limit];

    const rows = await this.prisma.$queryRawUnsafe<RawOpportunityRow[]>(
      `
      SELECT
        o.id,
        o.title,
        o.description,
        o.category,
        o.location,
        o.date,
        COALESCE(o.organization_name, org.name) AS "organizationName"
      FROM opportunities o
      LEFT JOIN organizations org ON org.id = o.organization_id
      WHERE o.embedding IS NOT NULL
        AND COALESCE(o.is_hidden, false) = false
        AND COALESCE(o.is_archived, false) = false
        AND COALESCE(o.is_closed, false) = false
        AND COALESCE(o.is_draft, false) = false
        ${cityClause}
      ORDER BY o.embedding <=> $1::vector
      LIMIT $2
      `,
      ...params,
    );

    return rows.map((row) => this.toContextItem(row));
  }

  private async textFallbackSearch(
    message: string,
    limit: number,
    requestedCity: string | null,
  ): Promise<AssistantContextItem[]> {
    const allTerms = this.searchTerms(message);
    const terms = requestedCity ? this.removeCityAndGenericTerms(allTerms, requestedCity) : allTerms;
    const phraseFilters: Prisma.OpportunityWhereInput[] = requestedCity
      ? []
      : [
          { title: { contains: message, mode: 'insensitive' as const } },
          { description: { contains: message, mode: 'insensitive' as const } },
          { category: { contains: message, mode: 'insensitive' as const } },
          { location: { contains: message, mode: 'insensitive' as const } },
        ];
    const orFilters: Prisma.OpportunityWhereInput[] = [
      ...phraseFilters,
      ...(terms.length > 0 ? [{ tags: { hasSome: terms } }] : []),
      ...terms.flatMap((term) => [
        { title: { contains: term, mode: 'insensitive' as const } },
        { description: { contains: term, mode: 'insensitive' as const } },
        { category: { contains: term, mode: 'insensitive' as const } },
        { location: { contains: term, mode: 'insensitive' as const } },
      ]),
    ];

    const rows = await this.prisma.opportunity.findMany({
      where: {
        isHidden: { not: true },
        isArchived: { not: true },
        isClosed: { not: true },
        isDraft: { not: true },
        ...(requestedCity
          ? { location: { contains: requestedCity, mode: 'insensitive' as const } }
          : {}),
        OR: orFilters.length > 0
          ? orFilters
          : [{ location: { contains: requestedCity ?? message, mode: 'insensitive' as const } }],
      },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
      take: Math.max(limit * 4, 32),
      select: {
        id: true,
        title: true,
        description: true,
        category: true,
        location: true,
        date: true,
        tags: true,
        organizationName: true,
        organization: { select: { name: true } },
      },
    });

    return (rows as TextOpportunityRow[])
      .map((row) => ({
        row,
        score: requestedCity && terms.length === 0 ? 1 : this.textMatchScore(row, terms),
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || a.row.date.localeCompare(b.row.date) || a.row.id.localeCompare(b.row.id))
      .slice(0, limit)
      .map(({ row }) =>
        this.toContextItem({
          id: row.id,
          title: row.title,
          description: row.description,
          category: row.category,
          location: row.location,
          date: row.date,
          organizationName: row.organizationName ?? row.organization?.name ?? null,
        }),
      );
  }

  private textMatchScore(row: TextOpportunityRow, terms: string[]): number {
    const title = row.title.toLocaleLowerCase('ru-RU');
    const description = row.description.toLocaleLowerCase('ru-RU');
    const category = row.category.toLocaleLowerCase('ru-RU');
    const location = (row.location ?? '').toLocaleLowerCase('ru-RU');
    const tags = (row.tags ?? []).map((tag) => tag.toLocaleLowerCase('ru-RU'));

    let score = 0;
    for (const term of terms) {
      if (category.includes(term)) score += 4;
      if (tags.some((tag) => tag.includes(term))) score += 3;
      if (title.includes(term)) score += 3;
      if (description.includes(term)) score += 1;
      if (location.includes(term)) score += 1;
    }
    return score;
  }

  private toContextItem(row: RawOpportunityRow): AssistantContextItem {
    const location = row.location ?? '';
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      category: row.category,
      city: location,
      location,
      date: row.date,
      organizationName: row.organizationName ?? '',
      detailPath: `/opportunities/${row.id}`,
    };
  }

  private toAssistantResponse(
    mlResult: MlAssistantResponse,
    contextItems: AssistantContextItem[],
  ): AssistantResponse {
    const byId = new Map(contextItems.map((item) => [item.id, item]));
    const referencedOpportunityIds = mlResult.referenced_opportunity_ids.filter((id) => byId.has(id));
    const selectedItems =
      referencedOpportunityIds.length > 0
        ? referencedOpportunityIds.map((id) => byId.get(id)).filter((item): item is AssistantContextItem => !!item)
        : contextItems.slice(0, 3);

    const opportunities = selectedItems.map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      category: formatCategoryLabel(item.category),
      city: item.city,
      location: item.location,
      date: item.date,
      organizationName: item.organizationName,
      detailPath: item.detailPath,
    }));

    return {
      answer: mlResult.answer,
      method: mlResult.method,
      referencedOpportunityIds,
      opportunities,
      contextCount: mlResult.context_count,
      reply: mlResult.answer,
      intent: 'opportunity_search',
      followUpSuggestions: this.followUpSuggestions(mlResult.method),
    };
  }

  private toModelContextItem(item: AssistantContextItem): AssistantContextItem {
    return {
      ...item,
      category: formatCategoryLabel(item.category),
    };
  }

  private localFallback(
    message: string,
    contextItems: AssistantContextItem[],
    requestedCity: string | null,
  ): MlAssistantResponse {
    if (contextItems.length === 0) {
      const answer = requestedCity && this.looksRussian(message)
        ? `В ${this.cityLocative(requestedCity)} я не нашёл подходящих возможностей по найденным данным. Можно уточнить запрос или посмотреть похожие проекты в других городах.`
        : this.looksRussian(message)
          ? 'Я не нашёл подходящих возможностей в найденных данных. Попробуйте уточнить город, тему или формат волонтёрства.'
          : 'I did not find suitable opportunities in the retrieved data. Try clarifying the city, topic, or volunteering format.';
      return {
        answer,
        method: 'rule_based_fallback',
        referenced_opportunity_ids: [],
        context_count: 0,
        llm_provider: null,
      };
    }

    const top = contextItems.slice(0, 3);
    const lines = this.looksRussian(message)
      ? ['Я нашел несколько подходящих возможностей по найденным данным:']
      : ['I found a few matching opportunities from the retrieved data:'];

    top.forEach((item, index) => {
      const meta = [formatCategoryLabelLower(item.category), item.city].filter(Boolean).join(', ');
      lines.push(`${index + 1}. ${item.title}${meta ? ` - ${meta}` : ''}`);
    });

    return {
      answer: lines.join('\n'),
      method: 'rule_based_fallback',
      referenced_opportunity_ids: top.map((item) => item.id),
      context_count: contextItems.length,
      llm_provider: null,
    };
  }

  private followUpSuggestions(method: 'rag' | 'rule_based_fallback'): string[] {
    if (method === 'rule_based_fallback') {
      return ['Уточнить город', 'Показать другие темы', 'Найти на выходных'];
    }
    return ['Показать похожие', 'Уточнить город', 'Найти на выходных'];
  }

  private extractRequestedCity(message: string): string | null {
    const normalized = message
      .toLocaleLowerCase('ru-RU')
      .replace(/ё/g, 'е')
      .replace(/\s+/g, ' ');

    if (/(^|[\s,.;!?])(?:в|по)?\s*москв[аеуы](?=$|[\s,.;!?])/u.test(normalized)) {
      return 'Москва';
    }
    if (/(^|[\s,.;!?])(?:в|по)?\s*казан[ьи](?=$|[\s,.;!?])/u.test(normalized)) {
      return 'Казань';
    }
    if (/(^|[\s,.;!?])(?:в|по)?\s*(?:санкт[-\s]?петербург(?:е)?|питер(?:е)?|спб)(?=$|[\s,.;!?])/u.test(normalized)) {
      return 'Санкт-Петербург';
    }
    if (/(^|[\s,.;!?])(?:в|по)?\s*екатеринбург(?:е)?(?=$|[\s,.;!?])/u.test(normalized)) {
      return 'Екатеринбург';
    }
    if (/(^|[\s,.;!?])(?:в|по)?\s*новосибирск(?:е)?(?=$|[\s,.;!?])/u.test(normalized)) {
      return 'Новосибирск';
    }

    return null;
  }

  private cityLocative(city: string): string {
    return CITY_LOCATIVE[city] ?? city;
  }

  private async getHistory(
    userId: string,
    clientHistory?: ChatMessage[],
  ): Promise<ChatMessage[]> {
    if (!this.redis.isEnabled) {
      return this.cleanHistory(clientHistory);
    }

    try {
      const key = `${HISTORY_KEY_PREFIX}${userId}`;
      const raw = await this.redis.get(key);
      if (raw) {
        return this.cleanHistory(JSON.parse(raw) as ChatMessage[]);
      }
    } catch (err) {
      this.logger.warn('Failed to read assistant history from Redis', err);
    }

    return this.cleanHistory(clientHistory);
  }

  private async appendHistory(userId: string, messages: ChatMessage[]): Promise<void> {
    if (!this.redis.isEnabled) return;

    try {
      const key = `${HISTORY_KEY_PREFIX}${userId}`;
      const raw = await this.redis.get(key);
      const existing = raw ? (JSON.parse(raw) as ChatMessage[]) : [];
      const updated = this.cleanHistory([...existing, ...messages]);
      await this.redis.setex(key, HISTORY_TTL, JSON.stringify(updated));
    } catch (err) {
      this.logger.warn('Failed to save assistant history to Redis', err);
    }
  }

  private cleanHistory(history?: ChatMessage[]): ChatMessage[] {
    return (history ?? [])
      .filter((message): message is ChatMessage =>
        (message.role === 'user' || message.role === 'assistant') &&
        typeof message.content === 'string' &&
        message.content.trim().length > 0,
      )
      .map((message) => ({
        role: message.role,
        content: message.content.trim().slice(0, 1000),
      }))
      .slice(-MAX_HISTORY);
  }

  private searchTerms(message: string): string[] {
    const normalized = message.toLocaleLowerCase('ru-RU');
    const terms = Array.from(
      new Set(
        normalized
          .split(/\s+/)
          .map((term) => term.replace(/[^\p{L}\p{N}-]+/gu, '').trim())
          .filter((term) => term.length > 2),
      ),
    );

    const additions: string[] = [];
    if (/животн|приют|собак|кош|кот/.test(normalized)) {
      additions.push('animals', 'animal', 'животные', 'приют', 'собак', 'кошк', 'кот');
    }
    if (/эколог|эко|природ|парк|лес|субботник|мусор|раздельн/.test(normalized)) {
      additions.push('ecology', 'eco', 'экология', 'эко', 'природа', 'парк', 'субботник');
    }
    if (/дет|школ|подрост|образован|наставнич/.test(normalized)) {
      additions.push('children', 'kids', 'education', 'дети', 'школ', 'подрост', 'образование', 'наставничество');
    }
    if (/моск/.test(normalized)) additions.push('моск', 'москва');
    if (/казан/.test(normalized)) additions.push('казан', 'казань');
    if (/петербург|спб/.test(normalized)) additions.push('петербург', 'санкт-петербург');

    return Array.from(new Set([...terms, ...additions])).slice(0, 30);
  }

  private removeCityAndGenericTerms(terms: string[], requestedCity: string): string[] {
    const cityStems: Record<string, string[]> = {
      Москва: ['москв', 'моск'],
      Казань: ['казан'],
      'Санкт-Петербург': ['санкт', 'петербург', 'питер', 'спб'],
      Екатеринбург: ['екатеринбург'],
      Новосибирск: ['новосибирск'],
    };
    const genericTerms = new Set([
      'хочу',
      'помочь',
      'помогать',
      'проект',
      'проекты',
      'проектов',
      'возможность',
      'возможности',
      'волонтер',
      'волонтёр',
      'волонтерство',
      'волонтёрство',
    ]);
    const stems = cityStems[requestedCity] ?? [];

    return terms.filter((term) => {
      const normalized = term.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
      if (genericTerms.has(normalized)) return false;
      return !stems.some((stem) => normalized.includes(stem));
    });
  }

  private toVectorLiteral(embedding: number[]): string {
    const values = embedding.map((value) => {
      const numberValue = Number(value);
      if (!Number.isFinite(numberValue)) {
        throw new Error('Embedding contains non-finite value');
      }
      return numberValue.toString();
    });
    return `[${values.join(',')}]`;
  }

  private looksRussian(message: string): boolean {
    return /[А-Яа-яЁё]/.test(message);
  }
}
