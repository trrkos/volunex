import { Injectable } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MlService } from '../ml/ml.service';
import type { TrackEventDto } from './dto/track-event.dto';
import type { ListProductEventsQueryDto } from './dto/list-product-events-query.dto';

export interface AbOpportunityRank {
  opportunityId: string;
  title: string;
  score: number | null;
  reasons: string[];
  algorithm: string;
}

export interface AbMetrics {
  avgMlScore: number;
  overlap: number;
  mlExclusive: number;
  ruleExclusive: number;
  mlCoverageScore: number;
  mlDiversity: number;
  ruleDiversity: number;
}

export interface ProductEventResponse {
  id: string;
  name: string;
  actorId: string | null;
  actorRole: string | null;
  occurredAt: string;
  props: Record<string, unknown> | null;
}

function toResponse(row: {
  id: string;
  name: string;
  actorId: string | null;
  actorRole: unknown;
  occurredAt: Date;
  props: unknown;
}): ProductEventResponse {
  return {
    id: row.id,
    name: row.name,
    actorId: row.actorId,
    actorRole: row.actorRole as string | null,
    occurredAt: row.occurredAt.toISOString(),
    props: row.props as Record<string, unknown> | null,
  };
}

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mlService: MlService,
  ) {}

  async track(
    dto: TrackEventDto,
    userId?: string | null,
    userRole?: string | null,
  ) {
    const occurredAt = dto.occurredAt
      ? new Date(dto.occurredAt)
      : new Date();
    const event = await this.prisma.productEvent.create({
      data: {
        name: dto.name,
        actorId: userId ?? null,
        actorRole: (userRole as UserRole) ?? null,
        occurredAt,
        props: (dto.props ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
    return { event: toResponse(event) };
  }

  /** Stats for organizer dashboard: opportunities with application counts and fill rate. */
  async getOrganizerStats(organizerId: string) {
    const opportunities = await this.prisma.opportunity.findMany({
      where: { organizerId, isDraft: false },
      select: {
        id: true,
        title: true,
        spotsTotal: true,
        spotsFilled: true,
        applications: {
          select: { status: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      opportunities: opportunities.map((opp) => {
        const byStatus = { pending: 0, approved: 0, rejected: 0 };
        for (const app of opp.applications) {
          if (app.status === 'PENDING') byStatus.pending++;
          else if (app.status === 'APPROVED' || app.status === 'COMPLETED') byStatus.approved++;
          else byStatus.rejected++;
        }
        const totalApplications = opp.applications.length;
        const capacity = opp.spotsTotal;
        const fillRate =
          capacity != null && capacity > 0
            ? Math.round((byStatus.approved / capacity) * 100)
            : null;
        return {
          id: opp.id,
          title: opp.title,
          totalApplications,
          byStatus,
          fillRate,
        };
      }),
    };
  }

  async list(query: ListProductEventsQueryDto) {
    const limit = Math.min(query.limit ?? 20, 100);
    const where: { name?: string; actorId?: string | null } = {};
    if (query.name) where.name = query.name;
    if (query.actorId !== undefined) where.actorId = query.actorId || null;

    const cursor =
      query.cursor && query.cursor.trim() ? { id: query.cursor } : undefined;

    const rows = await this.prisma.productEvent.findMany({
      where,
      orderBy: { occurredAt: 'desc' },
      take: limit + 1,
      ...(cursor && { cursor }),
    });

    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit).map(toResponse);
    const nextCursor =
      hasMore && items.length > 0 ? items[items.length - 1].id : null;

    return { items, nextCursor };
  }

  /** A/B comparison: ML vs rule-based recommendations for a volunteer. Admin only. */
  async getAbComparison(volunteerId?: string): Promise<{
    volunteer: { id: string; name: string; city: string | null; categories: string[]; skills: string[] };
    ruleResults: AbOpportunityRank[];
    mlResults: AbOpportunityRank[] | null;
    mlAvailable: boolean;
    metrics: AbMetrics;
    totalOpportunities: number;
    generatedAt: string;
  }> {
    const generatedAt = new Date().toISOString();

    // Step 1 — Pick volunteer
    let user: { id: string; name: string; city: string | null; bio: string | null; skills: string[] } | null = null;
    if (volunteerId) {
      user = await this.prisma.user.findUnique({
        where: { id: volunteerId, role: UserRole.VOLUNTEER },
        select: { id: true, name: true, city: true, bio: true, skills: true },
      });
    }
    if (!user) {
      const volunteerWithApp = await this.prisma.application.findFirst({
        where: { volunteer: { role: UserRole.VOLUNTEER } },
        select: { volunteerId: true },
      });
      if (!volunteerWithApp) {
        const anyVolunteer = await this.prisma.user.findFirst({
          where: { role: UserRole.VOLUNTEER },
          select: { id: true, name: true, city: true, bio: true, skills: true },
        });
        if (anyVolunteer) user = anyVolunteer;
      } else {
        user = await this.prisma.user.findUnique({
          where: { id: volunteerWithApp.volunteerId },
          select: { id: true, name: true, city: true, bio: true, skills: true },
        });
      }
    }
    if (!user) {
      return {
        volunteer: { id: '', name: '', city: null, categories: [], skills: [] },
        ruleResults: [],
        mlResults: null,
        mlAvailable: false,
        metrics: {
          avgMlScore: 0,
          overlap: 0,
          mlExclusive: 0,
          ruleExclusive: 0,
          mlCoverageScore: 0,
          mlDiversity: 0,
          ruleDiversity: 0,
        },
        totalOpportunities: 0,
        generatedAt,
      };
    }

    const applicationsWithCat = await this.prisma.application.findMany({
      where: { volunteerId: user.id },
      select: { opportunity: { select: { category: true } } },
    });
    const categories = [
      ...new Set(
        applicationsWithCat
          .map((a) => a.opportunity?.category)
          .filter((c): c is string => !!c),
      ),
    ];

    const volunteerProfile = {
      userId: user.id,
      name: user.name,
      city: user.city?.trim() ?? undefined,
      categories,
      skills: user.skills ?? [],
      bio: user.bio ?? undefined,
    };

    // Step 2 — Load 20 most recent non-draft opportunities
    const opportunities = await this.prisma.opportunity.findMany({
      where: { isDraft: false },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        title: true,
        description: true,
        location: true,
        category: true,
        tags: true,
      },
    });
    const totalOpportunities = opportunities.length;

    const opportunityItems = opportunities.map((o) => ({
      id: o.id,
      title: o.title,
      description: o.description ?? '',
      city: o.location?.trim() || undefined,
      categories: o.category ? [o.category] : [],
      skills: o.tags ?? [],
    }));

    const volCity = (user.city ?? '').trim().toLowerCase();
    const volCats = new Set(categories.map((c) => c.toLowerCase()));

    // Step 3 — Rule-based results
    const withRuleScore = opportunities
      .filter((o) => {
        const cityMatch = volCity && o.location?.toLowerCase().includes(volCity);
        const catMatch = o.category && volCats.has(o.category.toLowerCase());
        return cityMatch || catMatch;
      })
      .map((o) => {
        const cityMatch = volCity && o.location?.toLowerCase().includes(volCity);
        const catMatch = o.category && volCats.has(o.category.toLowerCase());
        const reasons: string[] = [];
        if (cityMatch && catMatch) reasons.push('Город и категория');
        else if (cityMatch) reasons.push('Совпадение по городу');
        else if (catMatch) reasons.push(`Совпадение по категории: ${o.category}`);
        return {
          opportunityId: o.id,
          title: o.title,
          score: null as number | null,
          reasons,
          algorithm: 'rule-based',
          _cityMatch: cityMatch ? 1 : 0,
          _catCount: o.category && volCats.has(o.category.toLowerCase()) ? 1 : 0,
        };
      })
      .sort((a, b) => {
        const aScore = a._cityMatch * 2 + a._catCount;
        const bScore = b._cityMatch * 2 + b._catCount;
        return bScore - aScore;
      })
      .slice(0, 10)
      .map(({ _cityMatch, _catCount, ...r }) => r);

    const ruleResults: AbOpportunityRank[] = withRuleScore;

    // Step 4 — ML results
    let mlResults: AbOpportunityRank[] | null = null;
    let mlAvailable = false;
    try {
      const mlRecs = await this.mlService.getRecommendations({
        volunteer: {
          userId: user.id,
          city: volunteerProfile.city,
          categories: volunteerProfile.categories,
          skills: volunteerProfile.skills,
          bio: volunteerProfile.bio,
        },
        opportunities: opportunityItems,
        topN: 10,
      });
      if (mlRecs.length > 0) {
        mlAvailable = true;
        const titleById = new Map(opportunities.map((o) => [o.id, o.title]));
        mlResults = mlRecs.map((r) => ({
          opportunityId: r.opportunityId,
          title: titleById.get(r.opportunityId) ?? r.opportunityId,
          score: r.score,
          reasons: r.reasons ?? [],
          algorithm: 'ml',
        }));
      }
    } catch {
      mlResults = null;
      mlAvailable = false;
    }

    // Step 5 — Metrics
    const ruleIds = new Set(ruleResults.map((r) => r.opportunityId));
    const mlIds = new Set((mlResults ?? []).map((r) => r.opportunityId));
    const overlap = [...ruleIds].filter((id) => mlIds.has(id)).length;
    const mlExclusive = (mlResults ?? []).filter((r) => !ruleIds.has(r.opportunityId)).length;
    const ruleExclusive = ruleResults.filter((r) => !mlIds.has(r.opportunityId)).length;
    const avgMlScore =
      mlResults && mlResults.length > 0
        ? mlResults.reduce((s, r) => s + (r.score ?? 0), 0) / mlResults.length
        : 0;
    const mlCoverageScore = ruleResults.length > 0 ? overlap / ruleResults.length : 0;
    const allCategories = new Set(opportunities.map((o) => o.category).filter(Boolean));
    const totalCat = allCategories.size || 1;
    const mlCatSet = new Set(
      (mlResults ?? [])
        .map((r) => opportunities.find((o) => o.id === r.opportunityId)?.category)
        .filter(Boolean),
    );
    const ruleCatSet = new Set(
      ruleResults
        .map((r) => opportunities.find((o) => o.id === r.opportunityId)?.category)
        .filter(Boolean),
    );
    const mlDiversity = mlCatSet.size / totalCat;
    const ruleDiversity = ruleCatSet.size / totalCat;

    return {
      volunteer: {
        id: user.id,
        name: user.name,
        city: user.city,
        categories: volunteerProfile.categories,
        skills: volunteerProfile.skills,
      },
      ruleResults,
      mlResults,
      mlAvailable,
      metrics: {
        avgMlScore,
        overlap,
        mlExclusive,
        ruleExclusive,
        mlCoverageScore,
        mlDiversity,
        ruleDiversity,
      },
      totalOpportunities,
      generatedAt,
    };
  }
}
