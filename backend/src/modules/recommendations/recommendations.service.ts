import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { OpportunityResponse } from '../opportunities/opportunities.service';
import { OpportunitiesService } from '../opportunities/opportunities.service';
import { MlService } from '../ml/ml.service';
import { AdminService } from '../admin/admin.service';
import { ABTestService, type ABVariant } from '../ab-test/ab-test.service';
import { formatCategoryLabelLower } from '../../common/category-labels';

export interface ReasonDetail {
  type: string;
  label: string;
  km?: number;
  similarity_pct?: number;
}

export interface RecommendationItem {
  opportunity: OpportunityResponse;
  reason: string;
  mlScore: number | null;
  mlReasons: string[];
  mlAlgorithm: string | null;
  bertScore: number | null;
  cfScore: number | null;
  sentimentBoost: number;
  reasonDetails: ReasonDetail[];
  abVariant?: ABVariant;
}

const TECHNICAL_ML_REASON_LABELS: Record<string, string | null> = {
  'engine:e5_precomputed': 'Подобрано по смысловому совпадению с вашим профилем',
  'engine:e5_runtime': 'Подобрано по смысловому совпадению с вашим запросом',
  'engine:tfidf_fallback': 'Подобрано по совпадению ключевых слов',
  reranked_by_cross_encoder: 'Результат дополнительно уточнён моделью ранжирования',
  cf_legacy: 'Учитывается история похожих откликов',
  cf_lightfm: 'Учитываются похожие интересы и взаимодействия пользователей',
  cf_skipped: null,
};

function mapTechnicalMlReason(reason: string): string | null | undefined {
  if (reason in TECHNICAL_ML_REASON_LABELS) return TECHNICAL_ML_REASON_LABELS[reason];
  if (reason.startsWith('engine:') || reason.startsWith('cf_')) return null;
  return undefined;
}

function localizeMlReason(reason: string): string {
  const match = reason.match(/^(Совпадение по (?:направлениям|категории): )(.+)$/u);
  if (!match) return reason;

  const labels = match[2]
    .split(',')
    .map((part) => formatCategoryLabelLower(part))
    .filter(Boolean);

  return `${match[1]}${labels.join(', ')}`;
}

function humanMlReasons(reasons: string[] | undefined): string[] {
  const visible: string[] = [];
  for (const reason of reasons ?? []) {
    const technicalLabel = mapTechnicalMlReason(reason);
    const label = technicalLabel === undefined ? localizeMlReason(reason) : technicalLabel;
    if (label && !visible.includes(label)) {
      visible.push(label);
    }
  }
  return visible;
}

const RECOMMENDATION_REASON_LABELS: Record<string, string> = {
  'pages.recommendations.reason.sameCategory':
    '\u0412 \u043a\u0430\u0442\u0435\u0433\u043e\u0440\u0438\u044f\u0445, \u0432 \u043a\u043e\u0442\u043e\u0440\u044b\u0445 \u0432\u044b \u0443\u0436\u0435 \u0443\u0447\u0430\u0441\u0442\u0432\u043e\u0432\u0430\u043b\u0438',
  'pages.recommendations.reason.nearYou':
    '\u0420\u044f\u0434\u043e\u043c \u0441 \u0432\u0430\u0448\u0438\u043c \u0433\u043e\u0440\u043e\u0434\u043e\u043c',
  'pages.recommendations.reason.default':
    '\u041c\u043e\u0436\u0435\u0442 \u0432\u0430\u043c \u043f\u043e\u0434\u043e\u0439\u0442\u0438',
};

function humanRecommendationReason(reason: string): string {
  return RECOMMENDATION_REASON_LABELS[reason] ?? reason;
}

function localizeReasonDetail(detail: ReasonDetail): ReasonDetail {
  if (detail.type !== 'category') return detail;

  const separatorIndex = detail.label.indexOf(':');
  if (separatorIndex < 0) {
    return { ...detail, label: formatCategoryLabelLower(detail.label) };
  }

  const prefix = detail.label.slice(0, separatorIndex + 1);
  const categories = detail.label
    .slice(separatorIndex + 1)
    .split(',')
    .map((part) => formatCategoryLabelLower(part))
    .filter(Boolean);

  return {
    ...detail,
    label: `${prefix} ${categories.join(', ')}`.trim(),
  };
}

@Injectable()
export class RecommendationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly opportunities: OpportunitiesService,
    private readonly mlService: MlService,
    private readonly adminService: AdminService,
    private readonly abTestService: ABTestService,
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
      select: { city: true, bio: true, skills: true, geoLat: true, geoLng: true },
    });
    const userCity = user?.city?.trim();
    const userLat = user?.geoLat != null ? Number(user.geoLat) : undefined;
    const userLng = user?.geoLng != null ? Number(user.geoLng) : undefined;

    const all = await this.opportunities.list(
      {
        limit: 100,
        cursor: undefined,
      },
      null,
    );

    const notApplied = all.items.filter((o) => !appliedIds.has(o.id));
    const candidateOpps = notApplied.filter((o) => !o.isHidden && !o.isClosed);
    const candidateIds = candidateOpps.map((o) => o.id);
    const [userEmbedding, opportunityEmbeddingMap] = await Promise.all([
      this.getUserEmbedding(userId),
      this.getOpportunityEmbeddings(candidateIds),
    ]);

    const volunteerProfile = {
      userId,
      city: userCity ?? undefined,
      lat: userLat,
      lng: userLng,
      categories: preferredCategories,
      skills: user?.skills ?? [],
      bio: user?.bio ?? undefined,
      embedding: userEmbedding ?? undefined,
    };
    const opportunitiesForMl = candidateOpps.map((o) => ({
      id: o.id,
      title: o.title,
      description: o.description,
      city: o.location?.trim() || undefined,
      lat: o.geo?.lat,
      lng: o.geo?.lng,
      categories: o.category ? [o.category] : [],
      skills: o.tags ?? [],
      embedding: opportunityEmbeddingMap.get(o.id) ?? undefined,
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

    // Fetch volunteer's review texts for review affinity
    const volunteerReviews = await this.prisma.review.findMany({
      where: { authorId: userId },
      select: { text: true },
    });
    const volunteerReviewTexts = volunteerReviews
      .map((r) => r.text)
      .filter((t): t is string => !!t);

    // Fetch reviews per candidate opportunity
    const oppReviews = await this.prisma.review.findMany({
      where: { opportunityId: { in: candidateIds } },
      select: { opportunityId: true, text: true },
    });
    const opportunityReviewMap: Record<string, string[]> = {};
    for (const r of oppReviews) {
      if (!r.text) continue;
      (opportunityReviewMap[r.opportunityId] ??= []).push(r.text);
    }

    const variant = await this.abTestService.assignVariant(userId);

    const mlPayload = {
      volunteer: volunteerProfile,
      opportunities: opportunitiesForMl,
      interactions,
      volunteerReviewTexts,
      opportunityReviewMap,
      topN: limitClamped,
    };

    let hybridResults: Awaited<ReturnType<MlService['getHybridRecommendations']>>;

    if (variant === 'CF') {
      hybridResults = await this.mlService.getCfOnlyRecommendations(mlPayload);
    } else if (variant === 'BERT') {
      hybridResults = await this.mlService.getBertOnlyRecommendations(mlPayload);
    } else {
      const mlSettings = await this.adminService.getMlSettings();
      hybridResults = await this.mlService.getHybridRecommendations({
        ...mlPayload,
        weights: {
          bert: mlSettings.bertWeight,
          cf: mlSettings.cfWeight,
          rules: mlSettings.rulesWeight,
        },
      });
    }

    const hybridMap = new Map(
      hybridResults.map((r) => [
        r.opportunityId,
        {
          finalScore: r.finalScore,
          reasons: humanMlReasons(r.reasons),
          reasonDetails: (r.reasonDetails ?? []).map(localizeReasonDetail),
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
      reasonDetails: ReasonDetail[];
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
        reason: humanRecommendationReason(reason),
        mlScore: ml?.finalScore ?? null,
        mlReasons: ml?.reasons ?? [],
        mlAlgorithm: ml?.algorithm ?? null,
        bertScore: ml?.bertScore ?? null,
        cfScore: ml?.cfScore ?? null,
        reasonDetails: ml?.reasonDetails ?? [],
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

    const results = topItems.map(
      ({ item, reason, mlScore, mlReasons, mlAlgorithm, bertScore, cfScore, reasonDetails }) => {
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
          reasonDetails,
          abVariant: variant,
        };
      },
    );

    for (const r of results) {
      this.abTestService.trackEvent({
        userId,
        eventType: 'recommendation_shown',
        opportunityId: r.opportunity.id,
        sessionId: `server-${Date.now()}`,
      }).catch(() => {});
    }

    return results;
  }

  private async getUserEmbedding(userId: string): Promise<number[] | null> {
    const rows = await this.prisma.$queryRawUnsafe<Array<{ embedding: string | null }>>(
      'SELECT profile_embedding::text AS embedding FROM users WHERE id = $1 AND profile_embedding IS NOT NULL',
      userId,
    );
    return this.parseVector(rows[0]?.embedding);
  }

  private async getOpportunityEmbeddings(ids: string[]): Promise<Map<string, number[]>> {
    if (ids.length === 0) return new Map();
    const placeholders = ids.map((_, index) => `$${index + 1}`).join(', ');
    const rows = await this.prisma.$queryRawUnsafe<Array<{ id: string; embedding: string | null }>>(
      `SELECT id, embedding::text AS embedding FROM opportunities WHERE id IN (${placeholders}) AND embedding IS NOT NULL`,
      ...ids,
    );
    return new Map(
      rows
        .map((row) => [row.id, this.parseVector(row.embedding)] as const)
        .filter((entry): entry is readonly [string, number[]] => entry[1] !== null),
    );
  }

  private parseVector(value: string | null | undefined): number[] | null {
    if (!value) return null;
    const trimmed = value.trim();
    if (!trimmed.startsWith('[') || !trimmed.endsWith(']')) return null;
    const parsed = trimmed
      .slice(1, -1)
      .split(',')
      .map((part) => Number(part.trim()));
    if (parsed.length !== 768 || parsed.some((part) => !Number.isFinite(part))) {
      return null;
    }
    return parsed;
  }
}
