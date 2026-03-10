import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { OpportunityResponse } from '../opportunities/opportunities.service';
import { OpportunitiesService } from '../opportunities/opportunities.service';

export interface RecommendationItem {
  opportunity: OpportunityResponse;
  reason: string;
}

@Injectable()
export class RecommendationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly opportunities: OpportunitiesService,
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
      select: { city: true },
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
    const withScore: { item: (typeof all.items)[0]; reason: string; score: number }[] = [];

    for (const opp of notApplied) {
      if (opp.isHidden || opp.isClosed) continue;
      let reason = 'pages.recommendations.reason.default';
      let score = 0;
      if (preferredCategories.length && preferredCategories.includes(opp.category)) {
        score = 80;
        reason = 'pages.recommendations.reason.sameCategory';
      } else if (userCity && opp.location?.toLowerCase().includes(userCity.toLowerCase())) {
        score = Math.max(score, 60);
        reason = 'pages.recommendations.reason.nearYou';
      } else {
        score = 40;
      }
      withScore.push({ item: opp, reason, score });
    }

    withScore.sort((a, b) => b.score - a.score);
    return withScore.slice(0, limitClamped).map(({ item, reason }) => ({
      opportunity: item,
      reason,
    }));
  }
}
