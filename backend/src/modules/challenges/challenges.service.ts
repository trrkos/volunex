import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { HourEntryStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BadgesService } from '../badges/badges.service';

@Injectable()
export class ChallengesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly badgesService: BadgesService,
  ) {}

  async getChallenges(userId?: string) {
    const now = new Date();
    const challenges = await this.prisma.challenge.findMany({
      where: { startDate: { lte: now }, endDate: { gte: now } },
      include: {
        participants: {
          select: { userId: true, progress: true, completed: true, joinedAt: true },
        },
      },
      orderBy: { endDate: 'asc' },
    });

    return challenges.map((c) => {
      const participantCount = c.participants.length;
      const userParticipant = userId
        ? c.participants.find((p) => p.userId === userId) ?? null
        : null;
      return {
        id: c.id,
        title: c.title,
        description: c.description,
        emoji: c.emoji,
        category: c.category,
        goalType: c.goalType,
        goalValue: c.goalValue,
        startDate: c.startDate.toISOString(),
        endDate: c.endDate.toISOString(),
        badgeId: c.badgeId,
        maxParticipants: c.maxParticipants,
        participantCount,
        joined: !!userParticipant,
        userProgress: userParticipant?.progress ?? 0,
        userCompleted: userParticipant?.completed ?? false,
      };
    });
  }

  async getChallenge(challengeId: string, userId?: string) {
    const challenge = await this.prisma.challenge.findUnique({
      where: { id: challengeId },
      include: {
        participants: {
          select: { userId: true, progress: true, completed: true, joinedAt: true },
          orderBy: { progress: 'desc' },
        },
      },
    });
    if (!challenge) throw new NotFoundException({ message: 'Challenge not found', code: 'NOT_FOUND' });

    const userParticipant = userId
      ? challenge.participants.find((p) => p.userId === userId) ?? null
      : null;

    const leaderboard = await this.buildLeaderboard(challenge.participants.slice(0, 20));

    return {
      id: challenge.id,
      title: challenge.title,
      description: challenge.description,
      emoji: challenge.emoji,
      category: challenge.category,
      goalType: challenge.goalType,
      goalValue: challenge.goalValue,
      startDate: challenge.startDate.toISOString(),
      endDate: challenge.endDate.toISOString(),
      badgeId: challenge.badgeId,
      maxParticipants: challenge.maxParticipants,
      participantCount: challenge.participants.length,
      joined: !!userParticipant,
      userProgress: userParticipant?.progress ?? 0,
      userCompleted: userParticipant?.completed ?? false,
      leaderboard,
    };
  }

  async joinChallenge(challengeId: string, userId: string) {
    const challenge = await this.prisma.challenge.findUnique({ where: { id: challengeId } });
    if (!challenge) throw new NotFoundException({ message: 'Challenge not found', code: 'NOT_FOUND' });

    const now = new Date();
    if (now > challenge.endDate) {
      throw new ConflictException({ message: 'Challenge has ended', code: 'CHALLENGE_ENDED' });
    }

    const existing = await this.prisma.challengeParticipant.findUnique({
      where: { challengeId_userId: { challengeId, userId } },
    });
    if (existing) {
      throw new ConflictException({ message: 'Already joined', code: 'ALREADY_JOINED' });
    }

    if (challenge.maxParticipants) {
      const count = await this.prisma.challengeParticipant.count({ where: { challengeId } });
      if (count >= challenge.maxParticipants) {
        throw new ConflictException({ message: 'Challenge is full', code: 'CHALLENGE_FULL' });
      }
    }

    const participant = await this.prisma.challengeParticipant.create({
      data: { challengeId, userId },
    });

    this.updateProgress(userId).catch(() => {});

    return participant;
  }

  async updateProgress(userId: string) {
    const now = new Date();
    const participations = await this.prisma.challengeParticipant.findMany({
      where: {
        userId,
        completed: false,
        challenge: { startDate: { lte: now }, endDate: { gte: now } },
      },
      include: { challenge: true },
    });

    for (const p of participations) {
      const progress = await this.calcProgress(userId, p.challenge);
      const justCompleted = !p.completed && progress >= p.challenge.goalValue;

      await this.prisma.challengeParticipant.update({
        where: { id: p.id },
        data: {
          progress,
          ...(justCompleted && { completed: true, completedAt: new Date() }),
        },
      });

      if (justCompleted && p.challenge.badgeId) {
        await this.badgesService.awardSingleBadge(userId, p.challenge.badgeId);
      }
    }
  }

  async getChallengeLeaderboard(challengeId: string) {
    const challenge = await this.prisma.challenge.findUnique({ where: { id: challengeId } });
    if (!challenge) throw new NotFoundException({ message: 'Challenge not found', code: 'NOT_FOUND' });

    const participants = await this.prisma.challengeParticipant.findMany({
      where: { challengeId },
      orderBy: { progress: 'desc' },
      take: 20,
    });

    return this.buildLeaderboard(participants);
  }

  private async calcProgress(userId: string, challenge: { goalType: string; goalValue: number; startDate: Date; endDate: Date }): Promise<number> {
    const { goalType, startDate, endDate } = challenge;

    if (goalType === 'hours') {
      const result = await this.prisma.hourEntry.aggregate({
        where: {
          volunteerId: userId,
          status: HourEntryStatus.VERIFIED,
          date: { gte: startDate, lte: endDate },
        },
        _sum: { hours: true },
      });
      return Number(result._sum.hours ?? 0);
    }

    if (goalType === 'projects') {
      return this.prisma.application.count({
        where: {
          volunteerId: userId,
          status: 'COMPLETED',
          completedAt: { gte: startDate, lte: endDate },
        },
      });
    }

    if (goalType === 'categories') {
      const apps = await this.prisma.application.findMany({
        where: {
          volunteerId: userId,
          status: { in: ['APPROVED', 'COMPLETED'] },
          appliedDate: { gte: startDate, lte: endDate },
        },
        include: { opportunity: { select: { category: true } } },
      });
      const unique = new Set(apps.map((a) => a.opportunity?.category).filter(Boolean));
      return unique.size;
    }

    if (goalType === 'streak') {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { currentStreak: true },
      });
      return user?.currentStreak ?? 0;
    }

    return 0;
  }

  private async buildLeaderboard(participants: { userId: string; progress: number; completed: boolean }[]) {
    if (participants.length === 0) return [];

    const userIds = participants.map((p) => p.userId);
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true, avatar: true },
    });
    const userMap = new Map(users.map((u) => [u.id, u]));

    return participants.map((p, idx) => ({
      rank: idx + 1,
      userId: p.userId,
      name: userMap.get(p.userId)?.name ?? 'Unknown',
      avatar: userMap.get(p.userId)?.avatar ?? null,
      progress: p.progress,
      completed: p.completed,
    }));
  }
}
