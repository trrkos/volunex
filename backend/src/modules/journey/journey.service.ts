import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { HourEntryStatus } from '@prisma/client';

export interface HeatmapDay {
  date: string;
  hours: number;
  projectTitle?: string;
}

export interface JourneyStats {
  totalHours: number;
  totalProjects: number;
  totalCities: number;
  certificatesCount: number;
  co2Saved: number;
  mealsEquivalent: number;
  treesPlanted: number;
}

export interface TimelineEvent {
  id: string;
  type: 'application' | 'hours' | 'badge' | 'certificate';
  title: string;
  description: string;
  date: string;
  meta?: Record<string, unknown>;
}

export interface CategoryStat {
  category: string;
  hours: number;
  projects: number;
}

@Injectable()
export class JourneyService {
  constructor(private readonly prisma: PrismaService) {}

  async getHeatmap(userId: string): Promise<HeatmapDay[]> {
    const since = new Date();
    since.setFullYear(since.getFullYear() - 1);

    const entries = await this.prisma.hourEntry.findMany({
      where: {
        volunteerId: userId,
        status: HourEntryStatus.VERIFIED,
        date: { gte: since },
      },
      select: { date: true, hours: true, opportunityTitle: true },
    });

    const map = new Map<string, { hours: number; projectTitle?: string }>();
    for (const e of entries) {
      const key = e.date.toISOString().slice(0, 10);
      const prev = map.get(key) ?? { hours: 0, projectTitle: undefined };
      map.set(key, {
        hours: prev.hours + Number(e.hours),
        projectTitle: prev.projectTitle ?? e.opportunityTitle ?? undefined,
      });
    }

    return Array.from(map.entries())
      .map(([date, value]) => ({
        date,
        hours: Math.round(value.hours * 100) / 100,
        projectTitle: value.projectTitle,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  async getStats(userId: string): Promise<JourneyStats> {
    const verifiedEntries = await this.prisma.hourEntry.findMany({
      where: { volunteerId: userId, status: HourEntryStatus.VERIFIED },
      select: { hours: true, opportunityId: true },
    });

    const totalHours = verifiedEntries.reduce((s, e) => s + Number(e.hours), 0);
    const uniqueOpps = new Set(verifiedEntries.map((e) => e.opportunityId));

    const opportunities = await this.prisma.opportunity.findMany({
      where: { id: { in: [...uniqueOpps] } },
      select: { location: true },
    });
    const cities = new Set(
      opportunities.map((o) => o.location?.trim().toLowerCase()).filter(Boolean),
    );

    const certificatesCount = await this.prisma.certificate.count({
      where: { volunteerId: userId },
    });

    return {
      totalHours: Math.round(totalHours * 100) / 100,
      totalProjects: uniqueOpps.size,
      totalCities: cities.size,
      certificatesCount,
      co2Saved: Math.round(totalHours * 0.5 * 10) / 10,
      mealsEquivalent: Math.round(totalHours * 2),
      treesPlanted: Math.round(totalHours / 8 * 10) / 10,
    };
  }

  async getTimeline(userId: string, limit = 15, offset = 0): Promise<TimelineEvent[]> {
    const events: TimelineEvent[] = [];

    const [applications, hourEntries, badges, certificates] = await Promise.all([
      this.prisma.application.findMany({
        where: { volunteerId: userId },
        select: {
          id: true,
          appliedDate: true,
          status: true,
          opportunity: { select: { title: true } },
        },
        orderBy: { appliedDate: 'desc' },
        take: 30,
      }),
      this.prisma.hourEntry.findMany({
        where: { volunteerId: userId, status: HourEntryStatus.VERIFIED },
        select: {
          id: true,
          date: true,
          hours: true,
          opportunityTitle: true,
        },
        orderBy: { date: 'desc' },
        take: 30,
      }),
      this.prisma.userBadge.findMany({
        where: { userId },
        select: {
          id: true,
          earnedAt: true,
          badge: { select: { name: true, emoji: true } },
        },
        orderBy: { earnedAt: 'desc' },
        take: 30,
      }),
      this.prisma.certificate.findMany({
        where: { volunteerId: userId },
        select: {
          id: true,
          issuedAt: true,
          periodLabel: true,
          hoursTotal: true,
        },
        orderBy: { issuedAt: 'desc' },
        take: 30,
      }),
    ]);

    for (const a of applications) {
      events.push({
        id: `app-submitted-${a.id}`,
        type: 'application',
        title: a.opportunity?.title ?? 'Заявка',
        description: 'Отправлена заявка',
        date: a.appliedDate.toISOString(),
        meta: { status: a.status, event: 'submitted' },
      });
      if (a.status === 'APPROVED' || a.status === 'COMPLETED') {
        events.push({
          id: `app-accepted-${a.id}`,
          type: 'application',
          title: a.opportunity?.title ?? 'Заявка',
          description: 'Заявка одобрена',
          date: a.appliedDate.toISOString(),
          meta: { status: a.status, event: 'accepted' },
        });
      }
    }

    for (const h of hourEntries) {
      events.push({
        id: `hrs-${h.id}`,
        type: 'hours',
        title: h.opportunityTitle ?? 'Часы',
        description: `${Number(h.hours)} ч зафиксировано`,
        date: h.date.toISOString(),
        meta: { hours: Number(h.hours) },
      });
    }

    for (const b of badges) {
      events.push({
        id: `bdg-${b.id}`,
        type: 'badge',
        title: `${b.badge.emoji} ${b.badge.name}`,
        description: 'Получен бейдж',
        date: b.earnedAt.toISOString(),
      });
    }

    for (const c of certificates) {
      events.push({
        id: `cert-${c.id}`,
        type: 'certificate',
        title: `Сертификат: ${c.periodLabel}`,
        description: `${Number(c.hoursTotal)} ч подтверждено`,
        date: c.issuedAt.toISOString(),
      });
    }

    events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return events.slice(offset, offset + limit);
  }

  async getCategories(userId: string): Promise<CategoryStat[]> {
    const entries = await this.prisma.hourEntry.findMany({
      where: { volunteerId: userId, status: HourEntryStatus.VERIFIED },
      select: {
        hours: true,
        opportunityId: true,
        opportunity: { select: { category: true } },
      },
    });

    const map = new Map<string, { hours: number; opps: Set<string> }>();
    for (const e of entries) {
      const cat = e.opportunity?.category ?? 'Другое';
      const entry = map.get(cat) ?? { hours: 0, opps: new Set<string>() };
      entry.hours += Number(e.hours);
      entry.opps.add(e.opportunityId);
      map.set(cat, entry);
    }

    return Array.from(map.entries())
      .map(([category, { hours, opps }]) => ({
        category,
        hours: Math.round(hours * 100) / 100,
        projects: opps.size,
      }))
      .sort((a, b) => b.hours - a.hours);
  }
}
