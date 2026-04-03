import { Injectable, NotFoundException } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../modules/prisma/prisma.service';
import { EventBusService } from '../common/event-bus/event-bus.service';
import { BadgesService } from '../modules/badges/badges.service';

const STREAK_MILESTONES = [7, 30, 100, 365] as const;

export interface StreakStats {
  currentStreak: number;
  longestStreak: number;
  streakFreezeAvailable: boolean;
  todayCompleted: boolean;
  nextMilestone: number | null;
  recentDays: string[];
}

export interface PublicStreakStats {
  currentStreak: number;
  longestStreak: number;
}

type StreakUpdatePayload = {
  userId: string;
  currentStreak: number;
  longestStreak: number;
  milestone: number | null;
};

function toUtcDateOnly(value: Date): Date {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
}

function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

@Injectable()
export class StreakService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: EventBusService,
    private readonly badgesService: BadgesService,
  ) {}

  async recordActivity(userId: string, activityType: string): Promise<StreakStats> {
    const now = new Date();
    const today = toUtcDateOnly(now);
    const yesterday = addDays(today, -1);
    let emittedPayload: StreakUpdatePayload | null = null;

    await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          currentStreak: true,
          longestStreak: true,
          streakFreezeUsed: true,
        },
      });
      if (!user) throw new NotFoundException({ message: 'User not found', code: 'NOT_FOUND' });

      const todayRecord = await tx.streakHistory.findUnique({
        where: { userId_date: { userId, date: today } },
      });

      let nextCurrentStreak = user.currentStreak;
      let nextLongestStreak = user.longestStreak;
      let nextFreezeUsed = user.streakFreezeUsed;

      if (!todayRecord) {
        const hasYesterdayRecord = !!(await tx.streakHistory.findUnique({
          where: { userId_date: { userId, date: yesterday } },
          select: { id: true },
        }));

        if (hasYesterdayRecord) {
          nextCurrentStreak = user.currentStreak > 0 ? user.currentStreak + 1 : 1;
        } else if (user.currentStreak > 0 && !user.streakFreezeUsed) {
          nextFreezeUsed = true;
          nextCurrentStreak = user.currentStreak + 1;
        } else {
          nextCurrentStreak = 1;
        }

        if (nextCurrentStreak > nextLongestStreak) {
          nextLongestStreak = nextCurrentStreak;
        }
      }

      await tx.user.update({
        where: { id: userId },
        data: {
          currentStreak: nextCurrentStreak,
          longestStreak: nextLongestStreak,
          lastStreakActivityAt: now,
          streakFreezeUsed: nextFreezeUsed,
        },
      });

      const upserted = await tx.streakHistory.upsert({
        where: { userId_date: { userId, date: today } },
        create: {
          userId,
          date: today,
          activityType,
          hoursLogged: 0,
          streakDay: nextCurrentStreak > 0 ? nextCurrentStreak : 1,
        },
        update: {
          activityType,
        },
      });

      emittedPayload = {
        userId,
        currentStreak: nextCurrentStreak,
        longestStreak: nextLongestStreak,
        milestone: STREAK_MILESTONES.includes(nextCurrentStreak as (typeof STREAK_MILESTONES)[number])
          ? nextCurrentStreak
          : null,
      };

      if (!todayRecord && upserted.streakDay !== nextCurrentStreak) {
        await tx.streakHistory.update({
          where: { id: upserted.id },
          data: { streakDay: nextCurrentStreak },
        });
      }
    });

    const payload = emittedPayload as StreakUpdatePayload | null;
    if (payload !== null) {
      await this.eventBus.publish('streak.updated', payload);
      if (payload.milestone) {
        this.badgesService.evaluate(userId).catch(() => {});
      }
    }

    return this.getStreakStats(userId);
  }

  async getStreakStats(userId: string): Promise<StreakStats> {
    const now = new Date();
    const today = toUtcDateOnly(now);
    const sevenDaysAgo = addDays(today, -6);

    const [user, todayRecord, recent] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          currentStreak: true,
          longestStreak: true,
          streakFreezeUsed: true,
        },
      }),
      this.prisma.streakHistory.findUnique({
        where: { userId_date: { userId, date: today } },
        select: { id: true },
      }),
      this.prisma.streakHistory.findMany({
        where: {
          userId,
          date: { gte: sevenDaysAgo, lte: today },
        },
        select: { date: true },
        orderBy: { date: 'asc' },
      }),
    ]);

    if (!user) throw new NotFoundException({ message: 'User not found', code: 'NOT_FOUND' });

    const nextMilestone = STREAK_MILESTONES.find((m) => m > user.currentStreak) ?? null;
    const recentDays = recent.map((row) => row.date.toISOString().slice(0, 10));

    return {
      currentStreak: user.currentStreak,
      longestStreak: user.longestStreak,
      streakFreezeAvailable: !user.streakFreezeUsed,
      todayCompleted: !!todayRecord,
      nextMilestone,
      recentDays,
    };
  }

  async getPublicStats(userId: string): Promise<PublicStreakStats> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { currentStreak: true, longestStreak: true },
    });
    if (!user) throw new NotFoundException({ message: 'User not found', code: 'NOT_FOUND' });
    return {
      currentStreak: user.currentStreak,
      longestStreak: user.longestStreak,
    };
  }

  @Cron('1 0 * * *')
  async handleMidnightStreaks(): Promise<void> {
    const now = new Date();
    const today = toUtcDateOnly(now);
    const yesterday = addDays(today, -1);

    const staleUsers = await this.prisma.user.findMany({
      where: {
        currentStreak: { gt: 0 },
        OR: [
          { lastStreakActivityAt: null },
          { lastStreakActivityAt: { lt: yesterday } },
        ],
      },
      select: {
        id: true,
        currentStreak: true,
        longestStreak: true,
        streakFreezeUsed: true,
      },
    });

    const canUseFreeze = staleUsers.filter((u) => !u.streakFreezeUsed);
    const shouldLose = staleUsers.filter((u) => u.streakFreezeUsed);

    if (canUseFreeze.length > 0) {
      await this.prisma.user.updateMany({
        where: { id: { in: canUseFreeze.map((u) => u.id) } },
        data: { streakFreezeUsed: true },
      });
    }

    for (const user of shouldLose) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { currentStreak: 0 },
      });
      await this.eventBus.publish('streak.lost', {
        userId: user.id,
        previousStreak: user.currentStreak,
      });
    }

    if (now.getUTCDay() === 1) {
      await this.prisma.user.updateMany({
        where: { streakFreezeUsed: true },
        data: { streakFreezeUsed: false },
      });
    }
  }
}
