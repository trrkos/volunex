import {
  ForbiddenException,
  NotFoundException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { EmbeddingsService } from '../ml/embeddings.service';
import type { CreateOpportunityDto } from './dto/create-opportunity.dto';
import type { UpdateOpportunityDto } from './dto/update-opportunity.dto';
import type { ListOpportunitiesQueryDto } from './dto/list-opportunities.dto';
import { OpportunityType as PrismaOpportunityType } from '@prisma/client';
import {
  extractAssistantQueryIntent,
  formatSearchTerms,
  hasStructuredIntent,
} from '../assistant/assistant-query-intent';

export interface SemanticSearchResult {
  opportunityId: string;
  score: number;
  title: string;
  algorithm: string;
  opportunity: OpportunityResponse | null;
}

/** API-facing opportunity shape (matches frontend Opportunity) */
export interface OpportunityResponse {
  id: string;
  title: string;
  organizerId: string;
  organizationId: string;
  organization: string;
  orgIsVerified: boolean;
  orgAvgRating: number | null;
  orgReviewCount: number;
  location: string;
  geo?: { lat: number; lng: number };
  date: string;
  type: string;
  description: string;
  imageUrl: string;
  category: string;
  spotsTotal: number;
  spotsFilled: number;
  tags: string[];
  createdAt?: string;
  updatedAt?: string;
  isArchived?: boolean;
  archivedAt?: string;
  isClosed?: boolean;
  closedAt?: string;
  isHidden?: boolean;
  hiddenReason?: string;
  hiddenAt?: string;
  isDraft?: boolean;
  formSchema?: Record<string, unknown> | null;
}

function prismaTypeToApi(type: PrismaOpportunityType): string {
  return type === 'LongTerm' ? 'Long-term' : type;
}

function apiTypeToPrisma(type: string): PrismaOpportunityType {
  if (type === 'Long-term') return 'LongTerm';
  if (type === 'Event') return 'Event';
  if (type === 'Remote') return 'Remote';
  return type as PrismaOpportunityType;
}

function toResponse(row: {
  id: string;
  title: string;
  organizerId: string;
  organizationId: string;
  organizationName: string | null;
  organization?: { name: string; isVerified: boolean; avgRating: number | null; reviewCount: number } | null;
  location: string | null;
  geoLat: unknown;
  geoLng: unknown;
  date: string;
  type: PrismaOpportunityType;
  description: string;
  imageUrl: string | null;
  category: string;
  spotsTotal: number;
  spotsFilled: number;
  tags: string[];
  createdAt: Date | null;
  updatedAt: Date | null;
  isArchived: boolean | null;
  archivedAt: Date | null;
  isClosed: boolean | null;
  closedAt: Date | null;
  isHidden: boolean | null;
  hiddenReason: string | null;
  hiddenAt: Date | null;
  isDraft: boolean | null;
  formSchema?: unknown;
}): OpportunityResponse {
  const lat = row.geoLat != null ? Number(row.geoLat) : undefined;
  const lng = row.geoLng != null ? Number(row.geoLng) : undefined;
  return {
    id: row.id,
    title: row.title,
    organizerId: row.organizerId,
    organizationId: row.organizationId,
    organization: row.organizationName ?? row.organization?.name ?? '',
    orgIsVerified: row.organization?.isVerified ?? false,
    orgAvgRating: row.organization?.avgRating ?? null,
    orgReviewCount: row.organization?.reviewCount ?? 0,
    location: row.location ?? '',
    geo: lat != null && lng != null ? { lat, lng } : undefined,
    date: row.date,
    type: prismaTypeToApi(row.type),
    description: row.description,
    imageUrl: row.imageUrl ?? '',
    category: row.category,
    spotsTotal: row.spotsTotal,
    spotsFilled: row.spotsFilled,
    tags: row.tags ?? [],
    createdAt: row.createdAt?.toISOString(),
    updatedAt: row.updatedAt?.toISOString(),
    isArchived: row.isArchived ?? undefined,
    archivedAt: row.archivedAt?.toISOString(),
    isClosed: row.isClosed ?? undefined,
    closedAt: row.closedAt?.toISOString(),
    isHidden: row.isHidden ?? undefined,
    hiddenReason: row.hiddenReason ?? undefined,
    hiddenAt: row.hiddenAt?.toISOString(),
    isDraft: row.isDraft ?? undefined,
    formSchema: (row.formSchema as Record<string, unknown> | null) ?? null,
  };
}

@Injectable()
export class OpportunitiesService {
  private readonly logger = new Logger(OpportunitiesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddings: EmbeddingsService,
  ) {}

  async create(userId: string, dto: CreateOpportunityDto): Promise<OpportunityResponse> {
    const member = await this.prisma.orgMember.findUnique({
      where: {
        organizationId_userId: { organizationId: dto.organizationId, userId },
      },
      include: { organization: true },
    });
    if (!member) {
      throw new ForbiddenException({
        message: 'You must be a member of the organization to create opportunities',
        code: 'FORBIDDEN',
      });
    }

    const orgName = dto.organizationName ?? member.organization.name;
    const isDraft = dto.isDraft === true;
    const opp = await this.prisma.opportunity.create({
      data: {
        title: dto.title,
        organizerId: userId,
        organizationId: dto.organizationId,
        organizationName: orgName,
        location: dto.location ?? null,
        geoLat: undefined,
        geoLng: undefined,
        date: dto.date ?? new Date().toISOString().slice(0, 10),
        type: dto.type ?? PrismaOpportunityType.Event,
        description: dto.description ?? '',
        imageUrl: dto.imageUrl,
        category: dto.category ?? 'other',
        spotsTotal: dto.spotsTotal ?? 1,
        spotsFilled: 0,
        tags: dto.tags ?? [],
        isDraft: isDraft,
        formSchema: dto.formSchema
          ? (dto.formSchema as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
      include: { organization: true },
    });
    void this.embeddings.updateOpportunityEmbedding(opp.id);
    return toResponse(opp);
  }

  async update(id: string, dto: UpdateOpportunityDto, userId: string): Promise<OpportunityResponse> {
    const existing = await this.prisma.opportunity.findUnique({
      where: { id },
      include: { organization: true },
    });
    if (!existing) {
      throw new NotFoundException({ message: 'Opportunity not found', code: 'NOT_FOUND' });
    }
    if (existing.organizerId !== userId) {
      const member = await this.prisma.orgMember.findUnique({
        where: {
          organizationId_userId: { organizationId: existing.organizationId, userId },
        },
      });
      if (!member) {
        throw new ForbiddenException({
          message: 'Only the organizer or org member can update this opportunity',
          code: 'FORBIDDEN',
        });
      }
    }

    const data: Record<string, unknown> = {};
    if (dto.title !== undefined) data.title = dto.title;
    if (dto.location !== undefined) data.location = dto.location;
    if (dto.date !== undefined) data.date = dto.date;
    if (dto.type !== undefined) data.type = dto.type;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.imageUrl !== undefined) data.imageUrl = dto.imageUrl;
    if (dto.category !== undefined) data.category = dto.category;
    if (dto.spotsTotal !== undefined) data.spotsTotal = dto.spotsTotal;
    if (dto.tags !== undefined) data.tags = dto.tags;
    if (dto.isClosed !== undefined) {
      data.isClosed = dto.isClosed;
      data.closedAt = dto.isClosed ? new Date() : null;
    }
    if (dto.isArchived !== undefined) {
      data.isArchived = dto.isArchived;
      data.archivedAt = dto.isArchived ? new Date() : null;
    }
    if (dto.isDraft !== undefined) data.isDraft = dto.isDraft;
    if (dto.formSchema !== undefined) {
      data.formSchema = dto.formSchema
        ? (dto.formSchema as Prisma.InputJsonValue)
        : Prisma.JsonNull;
    }

    const updated = await this.prisma.opportunity.update({
      where: { id },
      data,
      include: { organization: true },
    });
    void this.embeddings.updateOpportunityEmbedding(updated.id);
    return toResponse(updated);
  }

  async findById(
    id: string,
    requestorRole: UserRole | null,
    requestorId?: string,
  ): Promise<OpportunityResponse> {
    const opp = await this.prisma.opportunity.findUnique({
      where: { id },
      include: { organization: true },
    });
    if (!opp) {
      throw new NotFoundException({ message: 'Opportunity not found', code: 'NOT_FOUND' });
    }
    const isAdmin = requestorRole === UserRole.ADMIN || requestorRole === UserRole.MODERATOR;
    if (opp.isHidden && !isAdmin) {
      throw new NotFoundException({ message: 'Opportunity not found', code: 'NOT_FOUND' });
    }
    if (opp.isDraft) {
      const isOwnerOrMember =
        requestorId &&
        (opp.organizerId === requestorId ||
          (await this.prisma.orgMember.findUnique({
            where: {
              organizationId_userId: { organizationId: opp.organizationId, userId: requestorId },
            },
          })));
      if (!isOwnerOrMember && !isAdmin) {
        throw new NotFoundException({ message: 'Opportunity not found', code: 'NOT_FOUND' });
      }
    }
    return toResponse(opp);
  }

  async list(
    query: ListOpportunitiesQueryDto,
    requestorRole: UserRole | null,
  ): Promise<{ items: OpportunityResponse[]; nextCursor: string | null; total?: number }> {
    const limit = Math.min(query.limit ?? 20, 100);
    const isAdmin = requestorRole === UserRole.ADMIN || requestorRole === UserRole.MODERATOR;

    const where: Prisma.OpportunityWhereInput = {};
    if (!isAdmin) {
      where.isHidden = { not: true };
    }
    // Exclude inactive projects from the public catalog; organizer's own list (organizerId set) keeps management states.
    if (!query.organizerId) {
      where.isDraft = { not: true };
      where.isArchived = { not: true };
      where.isClosed = { not: true };
    }
    if (query.category) {
      where.category = query.category;
    }
    if (query.type !== undefined && query.type.trim() !== '') {
      where.type = apiTypeToPrisma(query.type);
    }
    if (query.organizerId) {
      where.organizerId = query.organizerId;
    }
    if (query.q && query.q.trim()) {
      const searchFilter = this.catalogSearchFilter(query.q);
      if (searchFilter) {
        where.AND = [...(Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : []), searchFilter];
      }
    }

    const bboxAll =
      query.bboxNorth != null &&
      query.bboxSouth != null &&
      query.bboxEast != null &&
      query.bboxWest != null;
    if (bboxAll) {
      where.geoLat = {
        gte: query.bboxSouth,
        lte: query.bboxNorth,
      };
      where.geoLng = {
        gte: query.bboxWest,
        lte: query.bboxEast,
      };
    }

    const cursor = query.cursor && query.cursor.trim() ? { id: query.cursor } : undefined;
    const orderBy = [{ date: 'asc' as const }, { id: 'asc' as const }];

    const rows = await this.prisma.opportunity.findMany({
      where,
      orderBy,
      take: limit + 1,
      cursor: cursor ?? undefined,
      include: { organization: true },
    });

    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit).map((r) => toResponse(r));
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].id : null;

    return { items, nextCursor };
  }

  private catalogSearchFilter(query: string): Prisma.OpportunityWhereInput | null {
    const q = query.trim();
    if (!q) return null;

    const intent = extractAssistantQueryIntent(q);
    if (hasStructuredIntent(intent)) {
      const filters: Prisma.OpportunityWhereInput[] = [];

      if (intent.requestedCity) {
        filters.push({ location: { contains: intent.requestedCity, mode: 'insensitive' } });
      }

      const concreteCategories = intent.requestedCategories.filter((category) => category !== 'online');
      if (concreteCategories.length > 0) {
        filters.push({
          OR: this.catalogCategoryFilters(concreteCategories),
        });
      }

      if (intent.requestedFormat) {
        const formatFilters = this.catalogFormatFilters(intent.requestedFormat);
        if (formatFilters.length > 0) filters.push({ OR: formatFilters });
      }

      return filters.length > 0 ? { AND: filters } : null;
    }

    const terms = this.catalogSearchTerms(q).slice(0, 8);
    if (terms.length === 0) return null;

    return {
      AND: terms.map((term) => ({
        OR: this.catalogTermFilters(term),
      })),
    };
  }

  private catalogCategoryFilters(categories: string[]): Prisma.OpportunityWhereInput[] {
    return [
      { category: { in: categories } },
    ];
  }

  private catalogFormatFilters(format: ReturnType<typeof extractAssistantQueryIntent>['requestedFormat']): Prisma.OpportunityWhereInput[] {
    if (!format) return [];
    const terms = formatSearchTerms(format);
    return [
      ...(format === 'online' ? [{ type: PrismaOpportunityType.Remote }] : []),
      ...terms.flatMap((term) => this.catalogTextFilters(term, ['title', 'description', 'location'])),
      ...(terms.length > 0 ? [{ tags: { hasSome: terms } }] : []),
    ];
  }

  private catalogTermFilters(term: string): Prisma.OpportunityWhereInput[] {
    return [
      ...this.catalogTextFilters(term, ['title', 'description', 'location', 'category', 'organizationName']),
      { tags: { hasSome: this.termVariants(term) } },
    ];
  }

  private catalogTextFilters(
    term: string,
    fields: Array<'title' | 'description' | 'location' | 'category' | 'organizationName'>,
  ): Prisma.OpportunityWhereInput[] {
    return this.termVariants(term).flatMap((variant) =>
      fields.map((field) => ({ [field]: { contains: variant, mode: 'insensitive' as const } })),
    );
  }

  private catalogSearchTerms(query: string): string[] {
    const stopwords = new Set([
      'хочу',
      'найти',
      'показать',
      'подобрать',
      'проект',
      'проекты',
      'проектов',
      'помощь',
      'помочь',
      'помогать',
      'волонтерство',
      'волонтерства',
      'волонтёрство',
      'волонтёрства',
      'инициатива',
      'инициативы',
    ]);

    const terms = query
      .toLocaleLowerCase('ru-RU')
      .replace(/ё/g, 'е')
      .split(/\s+/)
      .map((term) => term.replace(/[^\p{L}\p{N}-]+/gu, '').trim())
      .filter((term) => term.length > 2);

    const meaningful = terms.filter((term) => !stopwords.has(term));
    return Array.from(new Set(meaningful));
  }

  private termVariants(term: string): string[] {
    const variants = new Set([term]);
    const eIndexes = Array.from(term)
      .map((char, index) => (char === 'е' ? index : -1))
      .filter((index) => index >= 0)
      .slice(0, 4);
    for (let mask = 1; mask < 1 << eIndexes.length; mask += 1) {
      const chars = Array.from(term);
      eIndexes.forEach((index, bit) => {
        if (mask & (1 << bit)) chars[index] = 'ё';
      });
      variants.add(chars.join(''));
    }
    if (term.includes('ё')) variants.add(term.replace(/ё/g, 'е'));
    return Array.from(variants);
  }

  /**
   * Fallback: ILIKE search in PostgreSQL when ML service is unavailable.
   * Scores are intentionally conservative so broad/weak queries do not look
   * like exact semantic matches in the UI.
   */
  async ilikeSearch(
    query: string,
    requestorRole: UserRole | null,
    topN = 10,
  ): Promise<SemanticSearchResult[]> {
    const isAdmin = requestorRole === UserRole.ADMIN || requestorRole === UserRole.MODERATOR;
    const normalized = query.trim();
    const terms = Array.from(
      new Set(
        normalized
          .split(/\s+/)
          .map((term) => term.trim())
          .filter((term) => term.length > 2),
      ),
    ).slice(0, 20);
    const termFilters = terms.flatMap((term) => [
      { title: { contains: term, mode: 'insensitive' as const } },
      { description: { contains: term, mode: 'insensitive' as const } },
      { category: { contains: term, mode: 'insensitive' as const } },
    ]);
    const rows = await this.prisma.opportunity.findMany({
      where: {
        ...(isAdmin ? {} : { isHidden: { not: true } }),
        isDraft: { not: true },
        OR: [
          { title: { contains: normalized, mode: 'insensitive' } },
          { description: { contains: normalized, mode: 'insensitive' } },
          ...(terms.length > 0 ? [{ tags: { hasSome: terms } }] : []),
          ...termFilters,
        ],
      },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
      take: topN,
      include: { organization: true },
    });
    return rows.map((r) => ({
      opportunityId: r.id,
      score: this.fallbackSearchScore(normalized, terms, {
        title: r.title,
        description: r.description,
        category: r.category,
        tags: r.tags ?? [],
      }),
      title: r.title,
      algorithm: 'ilike_fallback',
      opportunity: toResponse(r),
    }));
  }

  private fallbackSearchScore(
    query: string,
    terms: string[],
    opportunity: { title: string; description: string; category: string; tags: string[] },
  ): number {
    const normalizedQuery = query.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
    const title = opportunity.title.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
    const description = opportunity.description.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
    const category = opportunity.category.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
    const tags = opportunity.tags.map((tag) => tag.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е'));

    let score = 0.42;
    if (normalizedQuery.length > 2 && title.includes(normalizedQuery)) score += 0.25;
    if (normalizedQuery.length > 2 && description.includes(normalizedQuery)) score += 0.12;

    for (const term of terms.slice(0, 6)) {
      if (title.includes(term)) score += 0.07;
      if (tags.some((tag) => tag.includes(term))) score += 0.05;
      if (category.includes(term)) score += 0.04;
      if (description.includes(term)) score += 0.02;
    }

    return Number(Math.min(0.92, score).toFixed(4));
  }
}
