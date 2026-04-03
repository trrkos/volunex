import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MlService } from '../ml/ml.service';

@Injectable()
export class SchedulingService {
  private readonly logger = new Logger(SchedulingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ml: MlService,
  ) {}

  async suggestTiming(
    organizerId: string,
    dto: {
      category: string;
      city?: string;
      durationHours?: number;
      targetVolunteers?: number;
    },
  ) {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const opportunities = await this.prisma.opportunity.findMany({
      where: { createdAt: { gte: sixMonthsAgo } },
      select: {
        date: true,
        category: true,
        location: true,
        _count: { select: { applications: true } },
      },
      take: 500,
    });

    const historicalData = opportunities
      .filter((o) => o.date)
      .map((o) => {
        const parsed = this.parseDate(o.date);
        return {
          dayOfWeek: parsed.dayOfWeek,
          hour: parsed.hour,
          applicationsCount: o._count.applications,
          category: o.category ?? '',
          city: o.location ?? '',
        };
      })
      .filter((e) => e.dayOfWeek);

    return this.ml.suggestEventTiming({
      category: dto.category,
      city: dto.city,
      durationHours: dto.durationHours ?? 4,
      targetVolunteers: dto.targetVolunteers ?? 10,
      organizerId,
      historicalData,
    });
  }

  private parseDate(dateStr: string): { dayOfWeek: string; hour: number } {
    const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return { dayOfWeek: '', hour: 10 };
      return { dayOfWeek: DAYS[d.getDay()], hour: d.getHours() || 10 };
    } catch {
      return { dayOfWeek: '', hour: 10 };
    }
  }
}
