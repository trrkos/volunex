import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { createHash } from 'crypto';

export type ABVariant = 'CF' | 'BERT';

export interface TrackEventDto {
  userId: string;
  eventType: string;
  opportunityId: string;
  sessionId: string;
  metadata?: Record<string, unknown>;
}

export interface VariantStats {
  users: number;
  shown: number;
  clicks: number;
  applications: number;
  completions: number;
  ctr: number;
  applicationRate: number;
  completionRate: number;
  avgPositionClicked: number;
}

export interface SignificanceResult {
  ctrPValue: number;
  applicationRatePValue: number;
  isSignificant: boolean;
  confidenceLevel: number;
  winner: ABVariant | null;
  recommendedAction: string;
}

export interface DailyTimeSeries {
  date: string;
  cfCtr: number;
  bertCtr: number;
  cfApplications: number;
  bertApplications: number;
}

export interface ABStats {
  cf: VariantStats;
  bert: VariantStats;
  significance: SignificanceResult;
  dailyTimeSeries: DailyTimeSeries[];
}

const CHI_SQUARE_TABLE: [number, number][] = [
  [10.828, 0.001],
  [7.879, 0.005],
  [6.635, 0.01],
  [5.024, 0.025],
  [3.841, 0.05],
  [2.706, 0.1],
  [1.642, 0.2],
  [0.455, 0.5],
];

function chiSquarePValue(statistic: number): number {
  for (const [threshold, p] of CHI_SQUARE_TABLE) {
    if (statistic >= threshold) return p;
  }
  return 1.0;
}

function chiSquareTest(
  successA: number,
  totalA: number,
  successB: number,
  totalB: number,
): { statistic: number; pValue: number } {
  const failA = totalA - successA;
  const failB = totalB - successB;
  const total = totalA + totalB;

  if (total === 0 || totalA === 0 || totalB === 0) {
    return { statistic: 0, pValue: 1.0 };
  }

  const observed = [successA, failA, successB, failB];
  const totalSuccess = successA + successB;
  const totalFail = failA + failB;
  const expected = [
    (totalA * totalSuccess) / total,
    (totalA * totalFail) / total,
    (totalB * totalSuccess) / total,
    (totalB * totalFail) / total,
  ];

  let statistic = 0;
  for (let i = 0; i < 4; i++) {
    if (expected[i] > 0) {
      statistic += (observed[i] - expected[i]) ** 2 / expected[i];
    }
  }

  return { statistic, pValue: chiSquarePValue(statistic) };
}

@Injectable()
export class ABTestService {
  private readonly logger = new Logger(ABTestService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async assignVariant(userId: string): Promise<ABVariant> {
    const existing = await this.prisma.aBCohort.findUnique({
      where: { userId },
    });
    if (existing) return existing.variant as ABVariant;

    const hash = createHash('sha256').update(userId).digest();
    const variant: ABVariant = hash[0] % 2 === 0 ? 'CF' : 'BERT';

    await this.prisma.aBCohort.create({
      data: { userId, variant },
    });

    this.logger.log(`Assigned variant ${variant} to user ${userId}`);
    return variant;
  }

  async trackEvent(dto: TrackEventDto): Promise<void> {
    const cohort = await this.prisma.aBCohort.findUnique({
      where: { userId: dto.userId },
    });
    const variant = cohort?.variant ?? 'UNKNOWN';

    await this.prisma.aBEvent.create({
      data: {
        userId: dto.userId,
        variant,
        eventType: dto.eventType,
        opportunityId: dto.opportunityId,
        sessionId: dto.sessionId,
        metadata: dto.metadata as object | undefined,
      },
    });

    if (this.redis.isEnabled) {
      const dateKey = new Date().toISOString().slice(0, 10);
      const counterKey = `ab:${variant}:${dto.eventType}:${dateKey}`;
      await this.redis.setex(
        counterKey,
        90 * 86400,
        String(
          parseInt((await this.redis.get(counterKey)) ?? '0', 10) + 1,
        ),
      );
    }
  }

  async getStats(from: Date, to: Date): Promise<ABStats> {
    const events = await this.prisma.aBEvent.findMany({
      where: {
        createdAt: { gte: from, lte: to },
      },
    });

    const cohortCounts = await this.prisma.aBCohort.groupBy({
      by: ['variant'],
      _count: true,
    });

    const cfUsers =
      cohortCounts.find((c) => c.variant === 'CF')?._count ?? 0;
    const bertUsers =
      cohortCounts.find((c) => c.variant === 'BERT')?._count ?? 0;

    const cfEvents = events.filter((e) => e.variant === 'CF');
    const bertEvents = events.filter((e) => e.variant === 'BERT');

    const countByType = (
      evts: typeof events,
      type: string,
    ) => evts.filter((e) => e.eventType === type).length;

    const cfShown = countByType(cfEvents, 'recommendation_shown');
    const cfClicks = countByType(cfEvents, 'click');
    const cfApplications = countByType(cfEvents, 'application');
    const cfCompletions = countByType(cfEvents, 'completion');

    const bertShown = countByType(bertEvents, 'recommendation_shown');
    const bertClicks = countByType(bertEvents, 'click');
    const bertApplications = countByType(bertEvents, 'application');
    const bertCompletions = countByType(bertEvents, 'completion');

    const safeRate = (num: number, den: number) =>
      den > 0 ? Math.round((num / den) * 10000) / 10000 : 0;

    const avgPosition = (evts: typeof events, type: string) => {
      const clicks = evts.filter((e) => e.eventType === type);
      if (clicks.length === 0) return 0;
      const positions = clicks
        .map((e) => {
          const meta = e.metadata as Record<string, unknown> | null;
          return typeof meta?.position === 'number' ? meta.position : null;
        })
        .filter((p): p is number => p !== null);
      if (positions.length === 0) return 0;
      return Math.round(
        (positions.reduce((a, b) => a + b, 0) / positions.length) * 100,
      ) / 100;
    };

    const cf: VariantStats = {
      users: cfUsers,
      shown: cfShown,
      clicks: cfClicks,
      applications: cfApplications,
      completions: cfCompletions,
      ctr: safeRate(cfClicks, cfShown),
      applicationRate: safeRate(cfApplications, cfClicks),
      completionRate: safeRate(cfCompletions, cfApplications),
      avgPositionClicked: avgPosition(cfEvents, 'click'),
    };

    const bert: VariantStats = {
      users: bertUsers,
      shown: bertShown,
      clicks: bertClicks,
      applications: bertApplications,
      completions: bertCompletions,
      ctr: safeRate(bertClicks, bertShown),
      applicationRate: safeRate(bertApplications, bertClicks),
      completionRate: safeRate(bertCompletions, bertApplications),
      avgPositionClicked: avgPosition(bertEvents, 'click'),
    };

    const ctrTest = chiSquareTest(cfClicks, cfShown, bertClicks, bertShown);
    const appTest = chiSquareTest(
      cfApplications,
      cfClicks,
      bertApplications,
      bertClicks,
    );

    const isSignificant = ctrTest.pValue < 0.05;
    const confidenceLevel = Math.round((1 - Math.min(ctrTest.pValue, appTest.pValue)) * 100);

    let winner: ABVariant | null = null;
    let recommendedAction: string;
    if (!isSignificant) {
      const totalEvents = cfShown + bertShown;
      const needed = Math.max(0, 1000 - totalEvents);
      recommendedAction = needed > 0
        ? `Необходимо ещё ~${needed} событий для достижения статистической значимости.`
        : 'Продолжите тест для получения более надёжных результатов.';
    } else {
      winner = cf.ctr > bert.ctr ? 'CF' : 'BERT';
      const improvement = Math.round(
        Math.abs(cf.ctr - bert.ctr) / Math.max(cf.ctr, bert.ctr, 0.0001) * 100,
      );
      recommendedAction = `${winner} показывает на ${improvement}% более высокий CTR с ${confidenceLevel}% уверенностью (p=${ctrTest.pValue.toFixed(3)}). Рекомендуется переключить на ${winner}.`;
    }

    const significance: SignificanceResult = {
      ctrPValue: ctrTest.pValue,
      applicationRatePValue: appTest.pValue,
      isSignificant,
      confidenceLevel,
      winner,
      recommendedAction,
    };

    const dailyTimeSeries = this.buildDailyTimeSeries(events, from, to);

    return { cf, bert, significance, dailyTimeSeries };
  }

  private buildDailyTimeSeries(
    events: Array<{ variant: string; eventType: string; createdAt: Date }>,
    from: Date,
    to: Date,
  ): DailyTimeSeries[] {
    const days: DailyTimeSeries[] = [];
    const current = new Date(from);
    current.setHours(0, 0, 0, 0);
    const end = new Date(to);
    end.setHours(23, 59, 59, 999);

    while (current <= end) {
      const dateStr = current.toISOString().slice(0, 10);
      const dayEvents = events.filter(
        (e) => e.createdAt.toISOString().slice(0, 10) === dateStr,
      );

      const cfShown = dayEvents.filter(
        (e) => e.variant === 'CF' && e.eventType === 'recommendation_shown',
      ).length;
      const cfClicks = dayEvents.filter(
        (e) => e.variant === 'CF' && e.eventType === 'click',
      ).length;
      const bertShown = dayEvents.filter(
        (e) => e.variant === 'BERT' && e.eventType === 'recommendation_shown',
      ).length;
      const bertClicks = dayEvents.filter(
        (e) => e.variant === 'BERT' && e.eventType === 'click',
      ).length;

      days.push({
        date: dateStr,
        cfCtr: cfShown > 0 ? Math.round((cfClicks / cfShown) * 10000) / 10000 : 0,
        bertCtr: bertShown > 0 ? Math.round((bertClicks / bertShown) * 10000) / 10000 : 0,
        cfApplications: dayEvents.filter(
          (e) => e.variant === 'CF' && e.eventType === 'application',
        ).length,
        bertApplications: dayEvents.filter(
          (e) => e.variant === 'BERT' && e.eventType === 'application',
        ).length,
      });

      current.setDate(current.getDate() + 1);
    }

    return days;
  }
}
