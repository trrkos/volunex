import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const XP_THRESHOLDS = [0, 100, 300, 700, 1500] as const;

const CATEGORY_SKILL_MAP: Record<string, string> = {
  ecology: 'Экология',
  education: 'Образование',
  social: 'Социальная помощь',
  animals: 'Помощь животным',
  health: 'Здоровье',
  sport: 'Спорт',
  culture: 'Культура',
  it: 'IT-волонтёрство',
  emergency: 'Экстренная помощь',
  other: 'Разное',
};

const SKILL_ICONS: Record<string, string> = {
  'Экология': '🌿',
  'Образование': '📚',
  'Социальная помощь': '🤝',
  'Помощь животным': '🐾',
  'Здоровье': '💊',
  'Спорт': '⚽',
  'Культура': '🎭',
  'IT-волонтёрство': '💻',
  'Экстренная помощь': '🚑',
  'Разное': '🔧',
};

export interface SkillNode {
  id: string;
  name: string;
  level: number;
  xp: number;
  xpToNext: number;
  projectsDone: number;
  icon: string;
}

export interface SkillEdge {
  from: string;
  to: string;
  strength: number;
}

export interface SkillGraphResponse {
  nodes: SkillNode[];
  edges: SkillEdge[];
  totalSkills: number;
  dominantSkill: string;
}

@Injectable()
export class SkillsService {
  constructor(private readonly prisma: PrismaService) {}

  getSkillLevel(xp: number): number {
    for (let i = XP_THRESHOLDS.length - 1; i >= 0; i--) {
      if (xp >= XP_THRESHOLDS[i]) return i + 1;
    }
    return 1;
  }

  private getXpToNext(xp: number, level: number): number {
    if (level >= XP_THRESHOLDS.length) return 0;
    return XP_THRESHOLDS[level] - xp;
  }

  async getSkillGraph(userId: string): Promise<SkillGraphResponse> {
    const skills = await this.prisma.volunteerSkill.findMany({
      where: { userId },
      orderBy: { xp: 'desc' },
    });

    if (!skills.length) {
      return { nodes: [], edges: [], totalSkills: 0, dominantSkill: '' };
    }

    const nodes: SkillNode[] = skills.map((s) => ({
      id: s.id,
      name: s.skillName,
      level: s.level,
      xp: s.xp,
      xpToNext: this.getXpToNext(s.xp, s.level),
      projectsDone: s.projectsDone,
      icon: SKILL_ICONS[s.skillName] ?? '🔧',
    }));

    const edges = this.buildEdges(skills);
    const dominantSkill = nodes[0]?.name ?? '';

    return { nodes, edges, totalSkills: nodes.length, dominantSkill };
  }

  async awardSkillXP(
    userId: string,
    skillName: string,
    xp: number,
  ): Promise<void> {
    const existing = await this.prisma.volunteerSkill.findUnique({
      where: { userId_skillName: { userId, skillName } },
    });

    if (existing) {
      const newXp = existing.xp + xp;
      const newLevel = this.getSkillLevel(newXp);
      await this.prisma.volunteerSkill.update({
        where: { id: existing.id },
        data: {
          xp: newXp,
          level: newLevel,
          projectsDone: { increment: 1 },
          lastUsedAt: new Date(),
        },
      });
    } else {
      await this.prisma.volunteerSkill.create({
        data: {
          userId,
          skillName,
          xp,
          level: this.getSkillLevel(xp),
          projectsDone: 1,
          lastUsedAt: new Date(),
        },
      });
    }
  }

  mapCategoryToSkill(category: string): string {
    return CATEGORY_SKILL_MAP[category.toLowerCase()] ?? CATEGORY_SKILL_MAP['other'];
  }

  private buildEdges(
    skills: { id: string; skillName: string; projectsDone: number }[],
  ): SkillEdge[] {
    if (skills.length < 2) return [];
    const edges: SkillEdge[] = [];
    for (let i = 0; i < skills.length; i++) {
      for (let j = i + 1; j < skills.length; j++) {
        const minProjects = Math.min(skills[i].projectsDone, skills[j].projectsDone);
        if (minProjects > 0) {
          edges.push({
            from: skills[i].id,
            to: skills[j].id,
            strength: Math.min(minProjects / 5, 1),
          });
        }
      }
    }
    return edges;
  }
}
