import { Injectable } from '@nestjs/common';
import { ApplicationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface CalendarDay {
  date: string;
  opportunities: {
    id: string;
    title: string;
    organization: string;
    location: string | null;
    date: string;
    status: string;
  }[];
}

export interface ConflictResult {
  hasConflict: boolean;
  conflictingOpportunity: {
    id: string;
    title: string;
    date: string;
    location: string | null;
  } | null;
}

@Injectable()
export class CalendarService {
  constructor(private readonly prisma: PrismaService) {}

  async getVolunteerCalendar(
    userId: string,
    month: number,
    year: number,
  ): Promise<CalendarDay[]> {
    const applications = await this.prisma.application.findMany({
      where: {
        volunteerId: userId,
        status: ApplicationStatus.APPROVED,
      },
      include: {
        opportunity: {
          select: {
            id: true,
            title: true,
            organizationName: true,
            location: true,
            date: true,
          },
        },
      },
    });

    const grouped = new Map<string, CalendarDay['opportunities']>();

    for (const app of applications) {
      const opp = app.opportunity;
      const parsed = this.parseOpportunityDate(opp.date);
      if (!parsed) continue;

      if (parsed.getMonth() + 1 !== month || parsed.getFullYear() !== year) {
        continue;
      }

      const key = parsed.toISOString().slice(0, 10);
      const list = grouped.get(key) ?? [];
      list.push({
        id: opp.id,
        title: opp.title,
        organization: opp.organizationName ?? '',
        location: opp.location,
        date: opp.date,
        status: app.status,
      });
      grouped.set(key, list);
    }

    return Array.from(grouped.entries())
      .map(([date, opportunities]) => ({ date, opportunities }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  async exportToICS(userId: string): Promise<Buffer> {
    const now = new Date();
    const applications = await this.prisma.application.findMany({
      where: {
        volunteerId: userId,
        status: ApplicationStatus.APPROVED,
      },
      include: {
        opportunity: {
          select: {
            id: true,
            title: true,
            description: true,
            location: true,
            date: true,
          },
        },
      },
    });

    const futureApps = applications.filter((app) => {
      const parsed = this.parseOpportunityDate(app.opportunity.date);
      return parsed && parsed >= now;
    });

    const lines: string[] = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Dobro//Volunteer Calendar//RU',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
    ];

    for (const app of futureApps) {
      const opp = app.opportunity;
      const parsed = this.parseOpportunityDate(opp.date);
      if (!parsed) continue;

      const dtStart = this.toICSDate(parsed, 10, 0);
      const dtEnd = this.toICSDate(parsed, 14, 0);
      const stamp = this.toICSDate(now, now.getHours(), now.getMinutes());
      const desc = (opp.description ?? '').replace(/\n/g, '\\n').slice(0, 500);

      lines.push(
        'BEGIN:VEVENT',
        `UID:${opp.id}@dobro.app`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${dtStart}`,
        `DTEND:${dtEnd}`,
        `SUMMARY:Volunteer - ${this.escapeICS(opp.title)}`,
        `DESCRIPTION:${this.escapeICS(desc)}`,
        ...(opp.location ? [`LOCATION:${this.escapeICS(opp.location)}`] : []),
        'END:VEVENT',
      );
    }

    lines.push('END:VCALENDAR');
    return Buffer.from(lines.join('\r\n'), 'utf-8');
  }

  async checkConflict(
    userId: string,
    newOpportunityId: string,
  ): Promise<ConflictResult> {
    const newOpportunity = await this.prisma.opportunity.findUnique({
      where: { id: newOpportunityId },
      select: { id: true, title: true, date: true, location: true },
    });

    if (!newOpportunity) {
      return { hasConflict: false, conflictingOpportunity: null };
    }

    const newDate = this.parseOpportunityDate(newOpportunity.date);
    if (!newDate) {
      return { hasConflict: false, conflictingOpportunity: null };
    }

    const approved = await this.prisma.application.findMany({
      where: {
        volunteerId: userId,
        status: ApplicationStatus.APPROVED,
      },
      include: {
        opportunity: {
          select: { id: true, title: true, date: true, location: true },
        },
      },
    });

    const newDateStr = newDate.toISOString().slice(0, 10);

    for (const app of approved) {
      const existingDate = this.parseOpportunityDate(app.opportunity.date);
      if (!existingDate) continue;
      if (existingDate.toISOString().slice(0, 10) === newDateStr) {
        return {
          hasConflict: true,
          conflictingOpportunity: {
            id: app.opportunity.id,
            title: app.opportunity.title,
            date: app.opportunity.date,
            location: app.opportunity.location,
          },
        };
      }
    }

    return { hasConflict: false, conflictingOpportunity: null };
  }

  private parseOpportunityDate(dateStr: string): Date | null {
    if (!dateStr) return null;
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? null : d;
  }

  private toICSDate(d: Date, hours: number, minutes: number): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const h = String(hours).padStart(2, '0');
    const min = String(minutes).padStart(2, '0');
    return `${y}${m}${day}T${h}${min}00Z`;
  }

  private escapeICS(text: string): string {
    return text.replace(/[\\;,]/g, (ch) => `\\${ch}`).replace(/\n/g, '\\n');
  }
}
