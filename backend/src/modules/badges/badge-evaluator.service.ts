import { Injectable } from '@nestjs/common';
import { HourEntryStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class BadgeEvaluatorService {
  constructor(private readonly prisma: PrismaService) {}

  async evaluateAndAward(userId: string): Promise<string[]> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        applications: {
          include: { opportunity: true },
        },
        hourEntries: true,
        certificates: true,
        userBadges: true,
      },
    });

    if (!user) return [];

    const alreadyEarned = new Set(user.userBadges.map((b) => b.badgeId));
    const newBadges: string[] = [];

    const award = async (badgeId: string) => {
      if (!alreadyEarned.has(badgeId)) {
        await this.prisma.userBadge.create({
          data: { userId, badgeId },
        });
        alreadyEarned.add(badgeId);
        newBadges.push(badgeId);
      }
    };

    const apps = user.applications;
    const approvedApps = apps.filter(
      (a) => a.status === 'APPROVED' || a.status === 'COMPLETED',
    );
    const totalHours = user.hourEntries
      .filter((h) => h.status === HourEntryStatus.VERIFIED)
      .reduce((sum, h) => sum + Number(h.hours), 0);

    if (apps.length >= 1) await award('first_application');
    if (approvedApps.length >= 1) await award('first_approved');
    if (
      user.city?.trim() &&
      user.bio?.trim() &&
      (user.skills?.length ?? 0) > 0
    ) {
      await award('profile_complete');
    }
    if (user.hourEntries.length >= 1) await award('first_hour');

    if (apps.length >= 5) await award('applications_5');
    if (apps.length >= 10) await award('applications_10');
    if (apps.length >= 25) await award('applications_25');
    if (totalHours >= 10) await award('hours_10');
    if (totalHours >= 50) await award('hours_50');
    if (totalHours >= 100) await award('hours_100');

    const uniqueCategories = new Set(
      apps.map((a) => a.opportunity?.category).filter(Boolean),
    );
    if (uniqueCategories.size >= 3) await award('categories_3');
    if (uniqueCategories.size >= 5) await award('categories_5');

    const uniqueCities = new Set(
      apps.map((a) => a.opportunity?.location).filter(Boolean),
    );
    if (uniqueCities.size >= 2) await award('cities_2');

    if (user.certificates.length >= 1) await award('certificate_1');
    if (user.certificates.length >= 5) await award('certificate_5');

    if (apps.length >= 5) {
      const rate = approvedApps.length / apps.length;
      if (rate >= 0.8) await award('approved_rate_80');
    }

    const monthKeys = apps
      .map((a) => {
        const d = new Date(a.appliedDate);
        return d.getFullYear() * 12 + d.getMonth();
      })
      .filter((m) => !Number.isNaN(m));
    const sortedMonths = [...new Set(monthKeys)].sort((a, b) => a - b);
    let consecutive = 1;
    for (let i = 1; i < sortedMonths.length; i++) {
      if (sortedMonths[i] === sortedMonths[i - 1] + 1) {
        consecutive++;
        if (consecutive >= 3) break;
      } else {
        consecutive = 1;
      }
    }
    if (consecutive >= 3) await award('streak_3');

    const userRank = await this.prisma.user.count({
      where: { createdAt: { lt: user.createdAt } },
    });
    if (userRank < 100) await award('early_adopter');

    const completedChallenges = await this.prisma.challengeParticipant.findMany({
      where: { userId, completed: true },
      include: { challenge: { select: { badgeId: true } } },
    });
    for (const cp of completedChallenges) {
      if (cp.challenge.badgeId) {
        await award(cp.challenge.badgeId);
      }
    }

    return newBadges;
  }
}
