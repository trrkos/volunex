import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { OpportunityType, Prisma } from '@prisma/client';
import { RedisService } from '../redis/redis.service';
import { PrismaService } from '../prisma/prisma.service';
import { MlService } from '../ml/ml.service';
import { formatCategoryLabel, formatCategoryLabelLower } from '../../common/category-labels';
import {
  type AssistantQueryIntent,
  categorySearchTerms,
  extractAssistantQueryIntent,
  formatIntentCategoryList,
  formatSearchTerms,
  hasStructuredIntent,
  intentSearchTerms,
  mergeAssistantQueryIntentWithHistory,
  opportunityHasExactRequestedCategory,
  opportunityMatchesAssistantIntent,
  scoreOpportunityForIntent,
} from './assistant-query-intent';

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
    const history = await this.getHistory(userId, clientHistory);
    const baseIntent = extractAssistantQueryIntent(normalizedMessage);
    const merged = mergeAssistantQueryIntentWithHistory(
      normalizedMessage,
      baseIntent,
      this.historyBeforeCurrentMessage(history, normalizedMessage),
    );
    const intent = merged.intent;
    const effectiveMessage = merged.message;
    const contextItems = await this.retrieveContextItems(effectiveMessage, intent);

    const mlResult =
      contextItems.length > 0
        ? await this.ml.ragChat({
            message: effectiveMessage,
            context_items: contextItems.map((item) => this.toModelContextItem(item)),
            conversation_history: history,
          })
        : null;

    const result = this.toAssistantResponse(
      mlResult ?? this.localFallback(effectiveMessage, contextItems, intent),
      contextItems,
      intent,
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
    intent: AssistantQueryIntent,
  ): Promise<AssistantContextItem[]> {
    if (intent.isWeakQuery) {
      return [];
    }

    if (hasStructuredIntent(intent)) {
      const exact = await this.textFallbackSearch(message, RETRIEVAL_LIMIT, intent);
      if (exact.length === 0) return [];

      try {
        const embeddings = await this.ml.embedTexts([message], 'query');
        const embedding = embeddings?.[0];
        if (!embedding) return exact;

        const semantic = await this.semanticSearch(
          embedding,
          RETRIEVAL_LIMIT,
          intent,
          this.shouldUseExactCategoryOnly(exact, intent),
        );
        return this.mergeContextItems(exact, semantic).slice(0, RETRIEVAL_LIMIT);
      } catch (err) {
        this.logger.warn(
          `Assistant structured semantic retrieval failed; using text fallback (${err instanceof Error ? err.name : 'unknown'})`,
        );
        return exact;
      }
    }

    try {
      const embeddings = await this.ml.embedTexts([message], 'query');
      const embedding = embeddings?.[0];
      if (embedding) {
        const semantic = await this.semanticSearch(embedding, RETRIEVAL_LIMIT, intent);
        if (semantic.length > 0) {
          const exact = await this.textFallbackSearch(message, RETRIEVAL_LIMIT, intent);
          return this.mergeContextItems(exact, semantic).slice(0, RETRIEVAL_LIMIT);
        }
      }
    } catch (err) {
      this.logger.warn(
        `Assistant semantic retrieval failed; using text fallback (${err instanceof Error ? err.name : 'unknown'})`,
      );
    }

    return this.textFallbackSearch(message, RETRIEVAL_LIMIT, intent);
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

  private shouldUseExactCategoryOnly(
    items: AssistantContextItem[],
    intent: AssistantQueryIntent,
  ): boolean {
    return (
      intent.requestedCategories.length > 0 &&
      items.length > 0 &&
      items.every((item) => opportunityHasExactRequestedCategory(item, intent))
    );
  }

  private async semanticSearch(
    embedding: number[],
    limit: number,
    intent: AssistantQueryIntent,
    exactCategoryOnly = false,
  ): Promise<AssistantContextItem[]> {
    if (embedding.length !== EMBEDDING_DIMENSIONS) {
      this.logger.warn(`Assistant query embedding has unexpected dimensions=${embedding.length}`);
      return [];
    }

    const params: unknown[] = [this.toVectorLiteral(embedding), limit];
    const structuredClause = this.semanticStructuredClause(intent, params, exactCategoryOnly);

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
        ${structuredClause}
      ORDER BY o.embedding <=> $1::vector
      LIMIT $2
      `,
      ...params,
    );

    return rows.map((row) => this.toContextItem(row));
  }

  private semanticStructuredClause(
    intent: AssistantQueryIntent,
    params: unknown[],
    exactCategoryOnly: boolean,
  ): string {
    const clauses: string[] = [];

    if (intent.requestedCity) {
      params.push(`%${intent.requestedCity}%`);
      clauses.push(`AND o.location ILIKE $${params.length}`);
    }

    if (intent.requestedCategories.length > 0) {
      const categoryTerms = categorySearchTerms(intent.requestedCategories);
      params.push(intent.requestedCategories);
      const categoriesParam = params.length;
      if (exactCategoryOnly) {
        clauses.push(`AND o.category = ANY($${categoriesParam}::text[])`);
      } else {
        params.push(categoryTerms);
        const termsParam = params.length;
        params.push(categoryTerms.map((term) => `%${term}%`));
        const likeParam = params.length;
        clauses.push(`
        AND (
          o.category = ANY($${categoriesParam}::text[])
          OR o.tags && $${termsParam}::text[]
          OR o.title ILIKE ANY($${likeParam}::text[])
          OR o.description ILIKE ANY($${likeParam}::text[])
        )
      `);
      }
    }

    if (intent.requestedFormat) {
      const formatTerms = formatSearchTerms(intent.requestedFormat);
      const formatClauses: string[] = [];
      if (formatTerms.length > 0) {
        params.push(formatTerms);
        const termsParam = params.length;
        params.push(formatTerms.map((term) => `%${term}%`));
        const likeParam = params.length;
        formatClauses.push(`o.tags && $${termsParam}::text[]`);
        formatClauses.push(`o.title ILIKE ANY($${likeParam}::text[])`);
        formatClauses.push(`o.description ILIKE ANY($${likeParam}::text[])`);
        formatClauses.push(`o.location ILIKE ANY($${likeParam}::text[])`);
      }
      if (intent.requestedFormat === 'online') {
        formatClauses.push("o.type::text = 'Remote'");
      }
      if (intent.requestedFormat === 'weekend') {
        formatClauses.push("(o.date ~ '^\\d{4}-\\d{2}-\\d{2}' AND EXTRACT(ISODOW FROM o.date::date) IN (6, 7))");
      }
      if (formatClauses.length > 0) {
        clauses.push(`
        AND (
          ${formatClauses.join('\n          OR ')}
        )
      `);
      }
    }

    return clauses.join('\n');
  }

  private structuredPrismaFilters(
    intent: AssistantQueryIntent,
    exactCategoryOnly = false,
  ): Prisma.OpportunityWhereInput[] {
    const filters: Prisma.OpportunityWhereInput[] = [];

    if (intent.requestedCity) {
      filters.push({ location: { contains: intent.requestedCity, mode: 'insensitive' } });
    }

    if (intent.requestedCategories.length > 0) {
      const categoryTerms = categorySearchTerms(intent.requestedCategories);
      filters.push(
        exactCategoryOnly
          ? { category: { in: intent.requestedCategories } }
          : { OR: this.categoryPrismaFilters(intent.requestedCategories, categoryTerms) },
      );
    }

    if (intent.requestedFormat) {
      const formatFilters = this.formatPrismaFilters(intent.requestedFormat);
      if (formatFilters.length > 0) {
        filters.push({ OR: formatFilters });
      }
    }

    return filters;
  }

  private categoryPrismaFilters(categories: string[], terms: string[]): Prisma.OpportunityWhereInput[] {
    return [
      { category: { in: categories } },
      ...(terms.length > 0 ? [{ tags: { hasSome: terms } }] : []),
      ...terms.flatMap((term) => [
        { title: { contains: term, mode: 'insensitive' as const } },
        { description: { contains: term, mode: 'insensitive' as const } },
        { category: { contains: term, mode: 'insensitive' as const } },
      ]),
    ];
  }

  private formatPrismaFilters(format: AssistantQueryIntent['requestedFormat']): Prisma.OpportunityWhereInput[] {
    if (!format) return [];
    const terms = formatSearchTerms(format);
    if (format === 'weekend') return [];
    return [
      ...(format === 'online' ? [{ type: OpportunityType.Remote }] : []),
      ...(terms.length > 0 ? [{ tags: { hasSome: terms } }] : []),
      ...terms.flatMap((term) => [
        { title: { contains: term, mode: 'insensitive' as const } },
        { description: { contains: term, mode: 'insensitive' as const } },
        { location: { contains: term, mode: 'insensitive' as const } },
      ]),
    ];
  }

  private textPrismaFilters(message: string, terms: string[]): Prisma.OpportunityWhereInput[] {
    return [
      { title: { contains: message, mode: 'insensitive' as const } },
      { description: { contains: message, mode: 'insensitive' as const } },
      { category: { contains: message, mode: 'insensitive' as const } },
      { location: { contains: message, mode: 'insensitive' as const } },
      ...(terms.length > 0 ? [{ tags: { hasSome: terms } }] : []),
      ...terms.flatMap((term) => [
        { title: { contains: term, mode: 'insensitive' as const } },
        { description: { contains: term, mode: 'insensitive' as const } },
        { category: { contains: term, mode: 'insensitive' as const } },
        { location: { contains: term, mode: 'insensitive' as const } },
      ]),
    ];
  }

  private async textFallbackSearch(
    message: string,
    limit: number,
    intent: AssistantQueryIntent,
  ): Promise<AssistantContextItem[]> {
    const terms = intentSearchTerms(message, intent);
    const structured = hasStructuredIntent(intent);
    const exactCategoryFilters = intent.requestedCategories.length > 0
      ? this.structuredPrismaFilters(intent, true)
      : [];
    const andFilters = this.structuredPrismaFilters(intent);
    const orFilters = structured ? [] : this.textPrismaFilters(message, terms);

    const exactRows = exactCategoryFilters.length > 0
      ? await this.findTextFallbackRows(exactCategoryFilters, this.textPrismaFilters(message, terms), limit)
      : [];
    const rows = exactRows.length > 0
      ? exactRows
      : exactCategoryFilters.length > 0
        ? await this.findTextFallbackRows(exactCategoryFilters, [], limit)
      : [];
    const fallbackRows = rows.length > 0
      ? rows
      : await this.findTextFallbackRows(andFilters, orFilters, limit);

    return (fallbackRows as TextOpportunityRow[])
      .filter((row) => !structured || opportunityMatchesAssistantIntent(row, intent))
      .map((row) => ({
        row,
        score: structured
          ? scoreOpportunityForIntent(row, intent, terms)
          : this.textMatchScore(row, terms),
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

  private async findTextFallbackRows(
    andFilters: Prisma.OpportunityWhereInput[],
    orFilters: Prisma.OpportunityWhereInput[],
    limit: number,
  ): Promise<TextOpportunityRow[]> {
    const rows = await this.prisma.opportunity.findMany({
      where: {
        isHidden: { not: true },
        isArchived: { not: true },
        isClosed: { not: true },
        isDraft: { not: true },
        ...(andFilters.length > 0 ? { AND: andFilters } : {}),
        ...(orFilters.length > 0 ? { OR: orFilters } : {}),
      },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
      take: Math.max(limit * 12, 120),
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

    return rows as TextOpportunityRow[];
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
    intent: AssistantQueryIntent,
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
      followUpSuggestions: this.followUpSuggestions(mlResult.method, intent),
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
    intent: AssistantQueryIntent,
  ): MlAssistantResponse {
    if (intent.isWeakQuery) {
      return {
        answer: this.looksRussian(message)
          ? 'Уточните, пожалуйста, что вам ближе: животные, экология, помощь детям, пожилым, спорт, культура или онлайн-волонтёрство.'
          : 'Please clarify what is closer to you: animals, ecology, helping children or elderly people, sport, culture, or online volunteering.',
        method: 'rule_based_fallback',
        referenced_opportunity_ids: [],
        context_count: 0,
        llm_provider: null,
      };
    }

    if (contextItems.length === 0) {
      return {
        answer: this.emptyFallbackAnswer(message, intent),
        method: 'rule_based_fallback',
        referenced_opportunity_ids: [],
        context_count: 0,
        llm_provider: null,
      };
    }

    const top = contextItems.slice(0, 3);
    const lines = this.looksRussian(message)
      ? ['Я нашёл несколько подходящих возможностей по найденным данным:']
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

  private emptyFallbackAnswer(message: string, intent: AssistantQueryIntent): string {
    const city = intent.requestedCity;
    const categories = intent.requestedCategories;

    if (this.looksRussian(message)) {
      if (city && categories.length > 0) {
        return `В ${this.cityLocative(city)} по теме «${formatIntentCategoryList(categories)}» я не нашёл подходящих возможностей по найденным данным. Можно уточнить запрос или посмотреть другие темы.`;
      }
      if (city) {
        return `В ${this.cityLocative(city)} я не нашёл подходящих возможностей по найденным данным. Можно уточнить запрос или посмотреть другие темы.`;
      }
      if (categories.length > 0) {
        return `По теме «${formatIntentCategoryList(categories)}» я не нашёл подходящих возможностей по найденным данным. Можно уточнить город или посмотреть другие темы.`;
      }
      return 'Я не нашёл подходящих возможностей в найденных данных. Попробуйте уточнить город, тему или формат волонтёрства.';
    }

    if (city && categories.length > 0) {
      return `I did not find suitable opportunities in ${city} for ${formatIntentCategoryList(categories)} in the retrieved data. Try clarifying the request or choosing another topic.`;
    }
    if (city) {
      return `I did not find suitable opportunities in ${city} in the retrieved data. Try clarifying the request or choosing another topic.`;
    }
    if (categories.length > 0) {
      return `I did not find suitable opportunities for ${formatIntentCategoryList(categories)} in the retrieved data. Try clarifying the city or choosing another topic.`;
    }
    return 'I did not find suitable opportunities in the retrieved data. Try clarifying the city, topic, or volunteering format.';
  }

  private followUpSuggestions(method: 'rag' | 'rule_based_fallback', intent: AssistantQueryIntent): string[] {
    if (intent.isWeakQuery) {
      return ['Животные', 'Экология', 'Помощь детям', 'Пожилые', 'Онлайн'];
    }
    if (method === 'rule_based_fallback') {
      return ['Уточнить город', 'Показать другие темы', 'Найти на выходных'];
    }
    return ['Показать похожие', 'Уточнить город', 'Найти на выходных'];
  }

  private cityLocative(city: string): string {
    return CITY_LOCATIVE[city] ?? city;
  }

  private async getHistory(
    userId: string,
    clientHistory?: ChatMessage[],
  ): Promise<ChatMessage[]> {
    const cleanedClientHistory = this.cleanHistory(clientHistory);
    if (cleanedClientHistory.length > 0) {
      return cleanedClientHistory;
    }

    if (!this.redis.isEnabled) {
      return [];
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

  private historyBeforeCurrentMessage(history: ChatMessage[], currentMessage: string): ChatMessage[] {
    const normalizedCurrent = currentMessage.trim();
    for (let index = history.length - 1; index >= 0; index -= 1) {
      const item = history[index];
      if (item.role === 'user' && item.content.trim() === normalizedCurrent) {
        return history.slice(0, index);
      }
    }
    return history;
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
