import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DNAType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

interface DNAQuestion {
  id: number;
  text: string;
  options: { text: string }[];
}

interface DNAProfile {
  title: string;
  description: string;
  strengths: string[];
  challenges: string[];
  bestRoles: string[];
  compatibleWith: string[];
  emoji: string;
}

interface DNAAnalysisResult {
  dnaType: string;
  scores: Record<string, number>;
  profile: DNAProfile;
  teamRecommendation: string;
}

interface AnswerItem {
  questionId: number;
  optionIndex: number;
}

const EMOJI_MAP: Record<string, string> = {
  LEADER: '👑',
  EXECUTOR: '⚡',
  CREATOR: '🎨',
  ORGANIZER: '📋',
  MEDIATOR: '🤝',
};

const TITLE_MAP: Record<string, string> = {
  LEADER: 'Natural Commander',
  EXECUTOR: 'Reliable Force',
  CREATOR: 'Innovation Engine',
  ORGANIZER: 'System Builder',
  MEDIATOR: 'Team Glue',
};

const COMPATIBLE_MAP: Record<string, string[]> = {
  LEADER: ['EXECUTOR', 'MEDIATOR'],
  EXECUTOR: ['LEADER', 'ORGANIZER'],
  CREATOR: ['ORGANIZER', 'MEDIATOR'],
  ORGANIZER: ['EXECUTOR', 'CREATOR'],
  MEDIATOR: ['LEADER', 'CREATOR'],
};

const CACHE_PREFIX = 'dna:badge:';
const CACHE_TTL = 3600;

@Injectable()
export class DNAService {
  private readonly logger = new Logger(DNAService.name);
  private readonly mlBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly redis: RedisService,
  ) {
    this.mlBaseUrl = this.config.get<string>('ML_SERVICE_URL', 'http://localhost:8000');
  }

  async getDNATest(): Promise<DNAQuestion[]> {
    const res = await fetch(`${this.mlBaseUrl}/dna/questions`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`ML service error: ${res.status}`);
    return res.json();
  }

  async submitDNA(userId: string, answers: AnswerItem[]) {
    const res = await fetch(`${this.mlBaseUrl}/dna/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, answers }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`ML service error: ${res.status}`);

    const result: DNAAnalysisResult = await res.json();

    const dnaType = result.dnaType as DNAType;
    const data = {
      dnaType,
      leaderScore: result.scores.LEADER ?? 0,
      executorScore: result.scores.EXECUTOR ?? 0,
      creatorScore: result.scores.CREATOR ?? 0,
      organizerScore: result.scores.ORGANIZER ?? 0,
      mediatorScore: result.scores.MEDIATOR ?? 0,
      answers: answers as unknown as import('@prisma/client').Prisma.InputJsonValue,
      completedAt: new Date(),
    };

    await this.prisma.volunteerDNA.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });

    await this.redis.del(`${CACHE_PREFIX}${userId}`);

    return result;
  }

  async getDNAProfile(userId: string) {
    const dna = await this.prisma.volunteerDNA.findUnique({
      where: { userId },
    });
    if (!dna) return null;

    const type = dna.dnaType as string;
    return {
      dnaType: type,
      scores: {
        LEADER: dna.leaderScore,
        EXECUTOR: dna.executorScore,
        CREATOR: dna.creatorScore,
        ORGANIZER: dna.organizerScore,
        MEDIATOR: dna.mediatorScore,
      },
      profile: {
        title: TITLE_MAP[type] ?? type,
        emoji: EMOJI_MAP[type] ?? '🧬',
        compatibleWith: COMPATIBLE_MAP[type] ?? [],
      },
      completedAt: dna.completedAt.toISOString(),
    };
  }

  async getDNABadge(userId: string) {
    const cached = await this.redis.get(`${CACHE_PREFIX}${userId}`);
    if (cached) return JSON.parse(cached);

    const dna = await this.prisma.volunteerDNA.findUnique({
      where: { userId },
      select: { dnaType: true },
    });
    if (!dna) return null;

    const type = dna.dnaType as string;
    const badge = {
      type,
      emoji: EMOJI_MAP[type] ?? '🧬',
      title: TITLE_MAP[type] ?? type,
    };

    await this.redis.setex(`${CACHE_PREFIX}${userId}`, CACHE_TTL, JSON.stringify(badge));
    return badge;
  }

  async getTeamCompatibility(userIds: string[]) {
    const dnaRecords = await this.prisma.volunteerDNA.findMany({
      where: { userId: { in: userIds } },
      select: { userId: true, dnaType: true },
    });

    if (dnaRecords.length < 2) {
      return { score: 0, members: [], suggestion: 'Not enough DNA profiles to analyze' };
    }

    const typeCounts: Record<string, number> = {};
    const members = dnaRecords.map((d) => {
      const type = d.dnaType as string;
      typeCounts[type] = (typeCounts[type] ?? 0) + 1;
      return {
        userId: d.userId,
        dnaType: type,
        emoji: EMOJI_MAP[type] ?? '🧬',
        title: TITLE_MAP[type] ?? type,
        suggestedRole: this.getSuggestedRole(type),
      };
    });

    const uniqueTypes = Object.keys(typeCounts).length;
    const diversity = uniqueTypes / 5;
    const balance = 1 - this.standardDeviation(Object.values(typeCounts)) / dnaRecords.length;
    const score = Math.round((diversity * 0.6 + balance * 0.4) * 100);

    const missingTypes = Object.keys(TITLE_MAP).filter((t) => !typeCounts[t]);
    const suggestion =
      missingTypes.length > 0
        ? `Consider adding a ${missingTypes.map((t) => TITLE_MAP[t]).join(' or ')} to balance the team.`
        : 'Great team balance across all DNA types!';

    return { score, members, suggestion };
  }

  private getSuggestedRole(type: string): string {
    const roleMap: Record<string, string> = {
      LEADER: 'Team Lead',
      EXECUTOR: 'Task Specialist',
      CREATOR: 'Creative Lead',
      ORGANIZER: 'Project Manager',
      MEDIATOR: 'Community Liaison',
    };
    return roleMap[type] ?? 'Team Member';
  }

  private standardDeviation(values: number[]): number {
    if (values.length === 0) return 0;
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const sq = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
    return Math.sqrt(sq);
  }
}
