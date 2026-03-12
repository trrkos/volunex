import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { OpportunityResponse } from '../opportunities/opportunities.service';
import { OpportunitiesService } from '../opportunities/opportunities.service';
import { MlService } from '../ml/ml.service';
import { AdminService } from '../admin/admin.service';

export interface RecommendationItem {
  opportunity: OpportunityResponse;
  reason: string;
  mlScore: number | null;
  mlReasons: string[];
  mlAlgorithm: string | null;
  bertScore: number | null;
  cfScore: number | null;
  sentimentBoost: number;
}

@Injectable()
export class RecommendationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly opportunities: OpportunitiesService,
    private readonly mlService: MlService,
    private readonly adminService: AdminService,
  ) {}

  /**
   * Rule-based v1: same category as user's past applications; optionally by user's city.
   * No PII in logs. Returns opportunities the user has not applied to.
   */
  async list(userId: string, limit: number): Promise<RecommendationItem[]> {
    const limitClamped = Math.min(Math.max(1, limit), 24);
    const appliedIds = await this.prisma.application
      .findMany({
        where: { volunteerId: userId },
        select: { opportunityId: true },
      })
      .then((rows) => new Set(rows.map((r) => r.opportunityId)));

    const applicationsWithOpp = await this.prisma.application.findMany({
      where: { volunteerId: userId },
      select: { opportunity: { select: { category: true } } },
    });
    const preferredCategories = [
      ...new Set(
        applicationsWithOpp
          .map((a) => a.opportunity?.category)
          .filter((c): c is string => !!c),
      ),
    ];

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { city: true, bio: true, skills: true },
    });
    const userCity = user?.city?.trim();

    const all = await this.opportunities.list(
      {
        limit: 100,
        cursor: undefined,
      },
      null,
    );

    const notApplied = all.items.filter((o) => !appliedIds.has(o.id));
    const candidateOpps = notApplied.filter((o) => !o.isHidden && !o.isClosed);

    const volunteerProfile = {
      userId,
      city: userCity ?? undefined,
      categories: preferredCategories,
      skills: user?.skills ?? [],
      bio: user?.bio ?? undefined,
    };
    const opportunitiesForMl = candidateOpps.map((o) => ({
      id: o.id,
      title: o.title,
      description: o.description,
      city: o.location?.trim() || undefined,
      categories: o.category ? [o.category] : [],
      skills: o.tags ?? [],
    }));

    // Load all applications as interaction signals for CF
    const allInteractions = await this.prisma.application.findMany({
      where: {
        opportunity: { isDraft: false },
      },
      select: {
        volunteerId: true,
        opportunityId: true,
        status: true,
      },
      take: 5000,
    });

    const interactions = allInteractions.map((a) => ({
      userId: a.volunteerId,
      opportunityId: a.opportunityId,
      weight:
        a.status === 'APPROVED' || a.status === 'COMPLETED'
          ? 2.0
          : a.status === 'PENDING'
            ? 1.0
            : 0.3,
    }));

    const mlSettings = await this.adminService.getMlSettings();
    const weights = {
      bert: mlSettings.bertWeight,
      cf: mlSettings.cfWeight,
      rules: mlSettings.rulesWeight,
    };

    const hybridResults = await this.mlService.getHybridRecommendations({
      volunteer: volunteerProfile,
      opportunities: opportunitiesForMl,
      interactions,
      topN: limitClamped,
      weights,
    });

    const hybridMap = new Map(
      hybridResults.map((r) => [
        r.opportunityId,
        {
          finalScore: r.finalScore,
          reasons: r.reasons,
          algorithm: r.algorithm,
          bertScore: r.bertScore,
          cfScore: r.cfScore,
        },
      ]),
    );

    const withMl: {
      item: (typeof all.items)[0];
      reason: string;
      mlScore: number | null;
      mlReasons: string[];
      mlAlgorithm: string | null;
      bertScore: number | null;
      cfScore: number | null;
    }[] = [];
    for (const opp of candidateOpps) {
      let reason = 'pages.recommendations.reason.default';
      if (preferredCategories.length && preferredCategories.includes(opp.category)) {
        reason = 'pages.recommendations.reason.sameCategory';
      } else if (userCity && opp.location?.toLowerCase().includes(userCity.toLowerCase())) {
        reason = 'pages.recommendations.reason.nearYou';
      }
      const ml = hybridMap.get(opp.id);
      withMl.push({
        item: opp,
        reason,
        mlScore: ml?.finalScore ?? null,
        mlReasons: ml?.reasons ?? [],
        mlAlgorithm: ml?.algorithm ?? null,
        bertScore: ml?.bertScore ?? null,
        cfScore: ml?.cfScore ?? null,
      });
    }

    if (hybridResults.length > 0) {
      withMl.sort((a, b) => {
        const sa = a.mlScore ?? -1;
        const sb = b.mlScore ?? -1;
        return sb - sa;
      });
    } else {
      withMl.sort((a, b) => {
        let scoreA = 40;
        let scoreB = 40;
        if (preferredCategories.length && preferredCategories.includes(a.item.category)) scoreA = 80;
        else if (userCity && a.item.location?.toLowerCase().includes(userCity.toLowerCase())) scoreA = 60;
        if (preferredCategories.length && preferredCategories.includes(b.item.category)) scoreB = 80;
        else if (userCity && b.item.location?.toLowerCase().includes(userCity.toLowerCase())) scoreB = 60;
        return scoreB - scoreA;
      });
    }

    const topItems = withMl.slice(0, limitClamped);
    const opportunityIds = topItems.map(({ item }) => item.id);

    const sentimentMap = new Map<string, number>();
    await Promise.allSettled(
      opportunityIds.map(async (id) => {
        const reviews = await this.prisma.review.findMany({
          where: { opportunityId: id },
          select: { rating: true, text: true },
        });
        if (reviews.length > 0) {
          const sentiment = await this.mlService.getOpportunitySentiment(
            id,
            reviews,
          );
          sentimentMap.set(id, sentiment.sentimentBoost ?? 0);
        }
      }),
    );

    return topItems.map(
      ({ item, reason, mlScore, mlReasons, mlAlgorithm, bertScore, cfScore }) => {
        const sentimentBoost = sentimentMap.get(item.id) ?? 0;
        const boostedScore =
          mlScore != null ? Math.min(1.0, mlScore + sentimentBoost) : null;
        return {
          opportunity: item,
          reason,
          mlScore: boostedScore,
          mlReasons,
          mlAlgorithm,
          bertScore,
          cfScore,
          sentimentBoost,
        };
      },
    );
  }
}
