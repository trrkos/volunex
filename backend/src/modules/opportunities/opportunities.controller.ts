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
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { IsString, MaxLength } from 'class-validator';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OptionalJwtGuard } from '../../common/guards/optional-jwt.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { OpportunitiesService } from './opportunities.service';
import { MlService } from '../ml/ml.service';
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
  @ApiBearerAuth('access-token')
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
  @ApiBearerAuth('access-token')
  async semanticSearch(
    @Body() dto: SemanticSearchDto,
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    const role = (user?.role as UserRole) ?? null;
    const topN = dto.topN ?? 10;

    // 1. Load candidate pool from DB (up to 200 for ML scoring)
    const { items } = await this.opportunities.list({ limit: 200 }, role);

    // 2. Try ML service
    const mlOpps = items.map((o) => ({
      id: o.id,
      title: o.title,
      description: o.description,
      city: o.location,
      categories: [o.category],
      skills: o.tags ?? [],
    }));

    const mlResults = await this.ml.naturalSearch({
      query: dto.query,
      opportunities: mlOpps,
      topN,
    });

    // 3. If ML returned results — enrich with full opportunity data
    if (mlResults.length > 0) {
      const byId = new Map(items.map((o) => [o.id, o]));
      const enriched = mlResults.map((r) => ({
        opportunityId: r.opportunityId,
        score: r.score,
        title: r.title,
        algorithm: (r as { algorithm?: string }).algorithm ?? 'tfidf',
        opportunity: byId.get(r.opportunityId) ?? null,
      }));
      return { query: dto.query, results: enriched, source: 'ml' };
    }

    // 4. Fallback: PostgreSQL ILIKE
    const fallback = await this.opportunities.ilikeSearch(dto.query, role, topN);
    return { query: dto.query, results: fallback, source: 'fallback' };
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
  @ApiBearerAuth('access-token')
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
  @ApiBearerAuth('access-token')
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
    } catch (err) {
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
  @ApiBearerAuth('access-token')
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
  @ApiBearerAuth('access-token')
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
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create opportunity (organizer only)' })
  @ApiResponse({ status: 201, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  create(@CurrentUser() user: JwtPayloadUser, @Body() dto: CreateOpportunityDto) {
    return this.opportunities.create(user.id, dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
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
