import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BadgeEvaluatorService } from './badge-evaluator.service';

@Injectable()
export class BadgesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly evaluator: BadgeEvaluatorService,
  ) {}

  async getUserBadges(userId: string) {
    const [allBadges, userBadges] = await Promise.all([
      this.prisma.badge.findMany({ orderBy: { category: 'asc' } }),
      this.prisma.userBadge.findMany({
        where: { userId },
        include: { badge: true },
      }),
    ]);

    const earnedMap = new Map(userBadges.map((ub) => [ub.badgeId, ub]));

    return allBadges.map((badge) => ({
      ...badge,
      earned: earnedMap.has(badge.id),
      earnedAt: earnedMap.get(badge.id)?.earnedAt ?? null,
      isNew:
        earnedMap.has(badge.id) && !earnedMap.get(badge.id)?.seenAt,
    }));
  }

  async markBadgesSeen(userId: string) {
    await this.prisma.userBadge.updateMany({
      where: { userId, seenAt: null },
      data: { seenAt: new Date() },
    });
  }

  evaluate(userId: string): Promise<string[]> {
    return this.evaluator.evaluateAndAward(userId);
  }

  async getNewBadgeCount(userId: string): Promise<number> {
    return this.prisma.userBadge.count({
      where: { userId, seenAt: null },
    });
  }

  async awardSingleBadge(userId: string, badgeId: string): Promise<boolean> {
    const badge = await this.prisma.badge.findUnique({ where: { id: badgeId } });
    if (!badge) return false;

    const existing = await this.prisma.userBadge.findUnique({
      where: { userId_badgeId: { userId, badgeId } },
    });
    if (existing) return false;

    await this.prisma.userBadge.create({ data: { userId, badgeId } });
    return true;
  }
}
