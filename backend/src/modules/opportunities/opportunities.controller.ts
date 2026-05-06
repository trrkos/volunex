import {
  Body,
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { IsString, MaxLength } from 'class-validator';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OptionalJwtGuard } from '../../common/guards/optional-jwt.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { OpportunitiesService, type OpportunityResponse, type SemanticSearchResult } from './opportunities.service';
import { MlService } from '../ml/ml.service';
import {
  extractAssistantQueryIntent,
  hasStructuredIntent,
  intentSearchTerms,
  opportunityHasExactRequestedCategory,
  opportunityMatchesAssistantIntent,
  scoreOpportunityForIntent,
  type AssistantQueryIntent,
} from '../assistant/assistant-query-intent';
import { CreateOpportunityDto } from './dto/create-opportunity.dto';
import { UpdateOpportunityDto } from './dto/update-opportunity.dto';
import { ListOpportunitiesQueryDto } from './dto/list-opportunities.dto';
import { SemanticSearchDto } from './dto/semantic-search.dto';
import { SuggestTagsDto } from './dto/suggest-tags.dto';

class CheckDuplicateDto {
  @IsString()
  @MaxLength(500)
  title!: string;

  @IsString()
  description!: string;
}

const DEMO_SEARCH_SYNONYMS: Array<{ match: RegExp; terms: string[] }> = [
  {
    match: /эколог|природ|парк|лес|дерев|раздельн|пластик/i,
    terms: ['экология', 'природа', 'парк', 'лес', 'деревья', 'река', 'раздельный сбор'],
  },
  {
    match: /дет|школь|учен|подрост|лагер|профориентац/i,
    terms: ['дети', 'школьники', 'ученики', 'подростки', 'образование', 'наставничество', 'профориентация', 'уроки'],
  },
  {
    match: /пожил|старш|пенсион|серебр/i,
    terms: ['пожилые', 'старшие', 'сопровождение', 'помощь дома', 'звонки'],
  },
  {
    match: /животн|приют|собак|кош|кот|корм|выгул/i,
    terms: ['животные', 'приют', 'собаки', 'кошки', 'коты', 'котокафе', 'уход', 'корм', 'выгул'],
  },
  {
    match: /донор|кров/i,
    terms: ['донорство', 'кровь', 'доноры', 'акция', 'Красный Крест'],
  },
  {
    match: /больниц|медицин|пациент|вакцин|здоров/i,
    terms: ['здоровье', 'больница', 'пациенты', 'медицина', 'навигация'],
  },
  {
    match: /\bIT\b|айт?и|нко|некоммер|сайт|дизайн|документ/i,
    terms: ['IT', 'НКО', 'сайт', 'дизайн', 'документы', 'удалённо', 'аудит'],
  },
  {
    match: /удал|онлайн|дистанц/i,
    terms: ['удалённо', 'онлайн', 'документы', 'звонки', 'перевод', 'наставничество'],
  },
  {
    match: /образован|образоват|обучен|учеб|учен|урок|домашн|дз|математ|репетитор/i,
    terms: ['образование', 'обучение', 'дети', 'школьники', 'ученики', 'подростки', 'наставничество', 'профориентация', 'математика', 'уроки'],
  },
  {
    match: /наставнич|ментор|проектн/i,
    terms: ['наставничество', 'подростки', 'проекты', 'образование', 'ментор'],
  },
];

function expandDemoSearchQuery(query: string): string {
  const additions = new Set<string>();
  for (const synonym of DEMO_SEARCH_SYNONYMS) {
    if (synonym.match.test(query)) {
      synonym.terms.forEach((term) => additions.add(term));
    }
  }
  return additions.size > 0 ? `${query} ${Array.from(additions).join(' ')}` : query;
}

const EXACT_MATCH_STOPWORDS = new Set(['помощь', 'помочь', 'волонтерство', 'волонтёрство', 'проект', 'проекты']);

function normalizeSearchText(value: string): string {
  return value.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
}

function getExactSearchTerms(query: string): string[] {
  const normalized = normalizeSearchText(query);
  const rawTerms = normalized
    .split(/\s+/)
    .map((term) => term.replace(/[^\p{L}\p{N}-]+/gu, '').trim())
    .filter((term) => term.length > 2 && !EXACT_MATCH_STOPWORDS.has(term));

  const terms = new Set<string>();
  for (const term of rawTerms) {
    terms.add(term);
    if (/^собак/.test(term)) {
      ['собак', 'собака', 'собаки', 'собакам', 'собаками'].forEach((variant) => terms.add(variant));
    }
    if (/^(кот|кош)/.test(term)) {
      ['кот', 'коты', 'котик', 'котокафе', 'кошк', 'кошки', 'кошек'].forEach((variant) => terms.add(variant));
    }
    if (/^приют/.test(term)) {
      terms.add('приют');
    }
    if (/^выгул/.test(term)) {
      terms.add('выгул');
    }
  }

  return Array.from(terms);
}

function exactTermBoost(
  query: string,
  opportunity: {
    title: string;
    description: string;
    category: string;
    tags: string[];
  } | null,
): number {
  if (!opportunity) return 0;

  const terms = getExactSearchTerms(query);
  if (terms.length === 0) return 0;

  const title = normalizeSearchText(opportunity.title);
  const description = normalizeSearchText(opportunity.description);
  const category = normalizeSearchText(opportunity.category);
  const tags = (opportunity.tags ?? []).map(normalizeSearchText);

  let boost = 0;
  for (const term of terms) {
    if (title.includes(term)) boost += 0.14;
    if (description.includes(term)) boost += 0.06;
    if (tags.some((tag) => tag.includes(term))) boost += 0.1;
    if (category.includes(term)) boost += 0.03;
  }

  const fullQuery = normalizeSearchText(query.trim());
  if (fullQuery.length > 2 && title.includes(fullQuery)) boost += 0.18;

  return Math.min(0.35, boost);
}

function rerankWithExactMatches<T extends { score: number; algorithm?: string; opportunity: {
  title: string;
  description: string;
  category: string;
  tags: string[];
} | null }>(query: string, results: T[], topN: number): Array<T & { exactBoost?: number; finalScore?: number }> {
  return results
    .map((result) => {
      const boost = exactTermBoost(query, result.opportunity);
      const finalScore = result.score + boost;
      return {
        ...result,
        score: Math.min(1, Number(finalScore.toFixed(4))),
        exactBoost: boost > 0 ? Number(boost.toFixed(4)) : undefined,
        finalScore: Number(finalScore.toFixed(4)),
        algorithm: boost > 0 && result.algorithm ? `${result.algorithm}+exact_rerank` : result.algorithm,
      };
    })
    .sort((a, b) => (b.finalScore ?? b.score) - (a.finalScore ?? a.score) || b.score - a.score)
    .slice(0, topN);
}

function structuredFallbackResults(
  query: string,
  candidates: OpportunityResponse[],
  intent: AssistantQueryIntent,
  topN: number,
): SemanticSearchResult[] {
  const terms = intentSearchTerms(query, intent);
  return candidates
    .map((opportunity) => {
      const intentScore = scoreOpportunityForIntent(opportunity, intent, terms);
      const exactBoost = exactTermBoost(query, opportunity);
      return {
        opportunityId: opportunity.id,
        score: Number(Math.min(0.92, 0.42 + intentScore * 0.025 + exactBoost).toFixed(4)),
        title: opportunity.title,
        algorithm: 'structured_fallback',
        opportunity,
      };
    })
    .filter((result) => result.score > 0.42)
    .sort((a, b) => b.score - a.score || a.opportunityId.localeCompare(b.opportunityId))
    .slice(0, topN);
}

function filterCandidatesByIntent(
  items: OpportunityResponse[],
  intent: AssistantQueryIntent,
): OpportunityResponse[] {
  const broadMatches = items.filter((opportunity) => opportunityMatchesAssistantIntent(opportunity, intent));
  if (intent.requestedCategories.length === 0) return broadMatches;

  const exactCategoryMatches = broadMatches.filter((opportunity) =>
    opportunityHasExactRequestedCategory(opportunity, intent),
  );
  return exactCategoryMatches.length > 0 ? exactCategoryMatches : broadMatches;
}

@ApiTags('opportunities')
@Controller('opportunities')
export class OpportunitiesController {
  constructor(
    private readonly opportunities: OpportunitiesService,
    private readonly ml: MlService,
  ) {}

  @Get()
  @UseGuards(OptionalJwtGuard)
  @ApiOperation({ summary: 'List opportunities (optional auth)' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiCookieAuth('access-token')
  list(
    @Query() query: ListOpportunitiesQueryDto,
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    const role = (user?.role as UserRole) ?? null;
    return this.opportunities.list(query, role);
  }

  /**
   * POST /opportunities/search/semantic
   * Natural language (RAG) search: TF-IDF or BERT via ML service.
   * Falls back to PostgreSQL ILIKE when ML service is unavailable.
   *
   * NOTE: this route must be declared BEFORE :id to avoid NestJS treating
   * "search" as an id param.
   */
  @Post('search/semantic')
  @UseGuards(OptionalJwtGuard)
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  @ApiOperation({
    summary: 'Natural language search over opportunities (RAG)',
    description:
      'Uses TF-IDF (default) or BERT embeddings (USE_BERT=true on ML service) to rank ' +
      'opportunities by semantic similarity to the query. ' +
      'Falls back to PostgreSQL ILIKE when ML service is unavailable.',
  })
  @ApiResponse({ status: 200, description: 'Search results sorted by score desc' })
  @ApiCookieAuth('access-token')
  async semanticSearch(
    @Body() dto: SemanticSearchDto,
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    const role = (user?.role as UserRole) ?? null;
    const topN = dto.topN ?? 10;
    const candidateTopN = Math.min(200, Math.max(topN * 3, topN));
    const intent = extractAssistantQueryIntent(dto.query);

    if (intent.isWeakQuery) {
      return { query: dto.query, results: [], source: 'weak_query' };
    }

    const searchQuery = expandDemoSearchQuery(dto.query);

    // 1. Load candidate pool from DB (up to 200 for ML scoring)
    const { items } = await this.opportunities.list({ limit: 200 }, role);
    const structured = hasStructuredIntent(intent);
    const candidates = structured ? filterCandidatesByIntent(items, intent) : items;

    if (structured && candidates.length === 0) {
      return { query: dto.query, results: [], source: 'structured_empty' };
    }

    // 2. Try ML service
    const mlOpps = candidates.map((o) => ({
      id: o.id,
      title: o.title,
      description: o.description,
      city: o.location,
      categories: [o.category],
      skills: o.tags ?? [],
    }));

    const mlResults = await this.ml.naturalSearch({
      query: searchQuery,
      opportunities: mlOpps,
      topN: candidateTopN,
    });

    // 3. If ML returned results — enrich with full opportunity data
    if (mlResults.length > 0) {
      const byId = new Map(candidates.map((o) => [o.id, o]));
      const enriched = mlResults.map((r) => ({
        opportunityId: r.opportunityId,
        score: r.score,
        title: r.title,
        algorithm: (r as { algorithm?: string }).algorithm ?? 'tfidf',
        opportunity: byId.get(r.opportunityId) ?? null,
      }));
      return { query: dto.query, results: rerankWithExactMatches(dto.query, enriched, topN), source: 'ml' };
    }

    // 4. Fallback: PostgreSQL ILIKE
    if (structured) {
      const fallback = structuredFallbackResults(dto.query, candidates, intent, candidateTopN);
      return { query: dto.query, results: rerankWithExactMatches(dto.query, fallback, topN), source: 'structured_fallback' };
    }

    const fallback = await this.opportunities.ilikeSearch(searchQuery, role, candidateTopN);
    return { query: dto.query, results: rerankWithExactMatches(dto.query, fallback, topN), source: 'fallback' };
  }

  /**
   * POST /opportunities/search — legacy alias for /search/semantic.
   * Kept for backward compatibility with older frontend calls.
   */
  @Post('search')
  @UseGuards(OptionalJwtGuard)
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  @ApiOperation({ summary: 'Natural language search (alias for /search/semantic)' })
  @ApiResponse({ status: 200, description: 'Search results sorted by score desc' })
  @ApiCookieAuth('access-token')
  async naturalSearch(
    @Body() dto: SemanticSearchDto,
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    return this.semanticSearch(dto, user);
  }

  /**
   * POST /opportunities/suggest-tags
   * Proxy to FastAPI tagging service. Returns AI-generated category/tag
   * suggestions for the opportunity creation/edit form.
   * Auth: ORGANIZER or ADMIN only.
   */
  @Post('suggest-tags')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ORGANIZER, UserRole.ADMIN)
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  @ApiCookieAuth('access-token')
  @ApiOperation({ summary: 'AI tag suggestions for opportunity (organizer/admin)' })
  @ApiResponse({ status: 200, description: 'Tag suggestions from ML service' })
  @ApiResponse({ status: 503, description: 'ML service unavailable' })
  async suggestTags(@Body() dto: SuggestTagsDto, @CurrentUser() user: JwtPayloadUser) {
    const role = user.role as UserRole;
    // Fetch lightweight corpus for TF-IDF (up to 200 opps, title+desc+category)
    const { items } = await this.opportunities.list({ limit: 200 }, role);
    const corpus = items.map((o) => ({
      id: o.id,
      title: o.title,
      description: o.description,
      category: o.category,
    }));

    try {
      const result = await this.ml.suggestTags({
        title: dto.title,
        description: dto.description,
        opportunities: corpus,
      });
      return result;
    } catch {
      throw new HttpException(
        'ML tagging service is currently unavailable. Please try again later.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }

  /**
   * POST /opportunities/check-duplicate
   * Checks whether a new opportunity is a duplicate of existing ones.
   * Uses TF-IDF cosine similarity via ML service.
   * Auth: ORGANIZER, ADMIN.
   */
  @Post('check-duplicate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ORGANIZER, UserRole.ADMIN)
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  @ApiCookieAuth('access-token')
  @ApiOperation({ summary: 'Check for duplicate opportunities (organizer/admin)' })
  @ApiResponse({ status: 200, description: 'Similarity results' })
  @ApiResponse({ status: 503, description: 'ML service unavailable' })
  async checkDuplicate(
    @Body() dto: CheckDuplicateDto,
    @CurrentUser() user: JwtPayloadUser,
  ) {
    const role = user.role as UserRole;
    const { items } = await this.opportunities.list({ limit: 200 }, role);
    const corpus = items.map((o) => ({
      id: o.id,
      title: o.title,
      description: o.description,
      category: o.category,
      city: o.location,
      date: o.date,
    }));
    return this.ml.findSimilarOpportunities(dto.title, dto.description, corpus, 5);
  }

  @Get(':id')
  @UseGuards(OptionalJwtGuard)
  @ApiOperation({ summary: 'Get opportunity by ID' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 404, description: 'Not found' })
  @ApiCookieAuth('access-token')
  getById(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    const role = (user?.role as UserRole) ?? null;
    return this.opportunities.findById(id, role, user?.id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ORGANIZER)
  @ApiCookieAuth('access-token')
  @ApiOperation({ summary: 'Create opportunity (organizer only)' })
  @ApiResponse({ status: 201, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  create(@CurrentUser() user: JwtPayloadUser, @Body() dto: CreateOpportunityDto) {
    return this.opportunities.create(user.id, dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiCookieAuth('access-token')
  @ApiOperation({ summary: 'Update opportunity' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Not found' })
  update(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: UpdateOpportunityDto,
  ) {
    return this.opportunities.update(id, dto, user.id);
  }
}
