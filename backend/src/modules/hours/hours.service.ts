import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  Injectable,
} from '@nestjs/common';
import { ApplicationStatus, HourEntryStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BadgesService } from '../badges/badges.service';
import { StreakService } from '../../streak/streak.service';
import { SkillsService } from '../skills/skills.service';
import { ChallengesService } from '../challenges/challenges.service';
import type { AddHourEntryDto } from './dto/add-hour-entry.dto';
import type { SetHourEntryStatusDto } from './dto/set-hour-entry-status.dto';
import type { ListHoursQueryDto } from './dto/list-hours.dto';

export interface HourEntryResponse {
  id: string;
  volunteerId: string;
  opportunityId: string;
  opportunityTitle: string | null;
  organizerId: string;
  date: string;
  hours: number;
  note: string | null;
  status: string;
  reviewerNote: string | null;
  createdAt: string;
  updatedAt: string;
}

function toEntryResponse(row: {
  id: string;
  volunteerId: string;
  opportunityId: string;
  opportunityTitle: string | null;
  organizerId: string;
  date: Date;
  hours: unknown;
  note: string | null;
  status: HourEntryStatus;
  reviewerNote: string | null;
  createdAt: Date;
  updatedAt: Date;
}): HourEntryResponse {
  return {
    id: row.id,
    volunteerId: row.volunteerId,
    opportunityId: row.opportunityId,
    opportunityTitle: row.opportunityTitle,
    organizerId: row.organizerId,
    date: row.date.toISOString().slice(0, 10),
    hours: Number(row.hours),
    note: row.note,
    status: row.status,
    reviewerNote: row.reviewerNote,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

@Injectable()
export class HoursService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly badgesService: BadgesService,
    private readonly streakService: StreakService,
    private readonly skillsService: SkillsService,
    private readonly challengesService: ChallengesService,
  ) {}

  async addEntry(volunteerId: string, dto: AddHourEntryDto) {
    const opportunity = await this.prisma.opportunity.findUnique({
      where: { id: dto.opportunityId },
    });
    if (!opportunity) {
      throw new NotFoundException({ message: 'Opportunity not found', code: 'NOT_FOUND' });
    }

    const application = await this.prisma.application.findUnique({
      where: {
        opportunityId_volunteerId: { opportunityId: dto.opportunityId, volunteerId },
      },
    });
    if (!application || (application.status !== ApplicationStatus.APPROVED && application.status !== ApplicationStatus.COMPLETED)) {
      throw new ForbiddenException({
        message: 'You must have an approved or completed application for this opportunity',
        code: 'FORBIDDEN',
      });
    }

    const date = new Date(dto.date);
    if (isNaN(date.getTime())) {
      throw new BadRequestException({ message: 'Invalid date', code: 'VALIDATION' });
    }

    const now = new Date();
    const entry = await this.prisma.hourEntry.create({
      data: {
        volunteerId,
        opportunityId: dto.opportunityId,
        opportunityTitle: opportunity.title,
        organizerId: opportunity.organizerId,
        date,
        hours: dto.hours,
        note: dto.note,
        status: HourEntryStatus.PENDING,
        createdAt: now,
        updatedAt: now,
      },
    });

    this.badgesService.evaluate(volunteerId).catch(() => {});
    this.streakService.recordActivity(volunteerId, 'hours_logged').catch(() => {});
    this.challengesService.updateProgress(volunteerId).catch(() => {});

    const skillName = this.skillsService.mapCategoryToSkill(opportunity.category);
    const xpGained = Math.round(Number(dto.hours) * 10);
    this.skillsService.awardSkillXP(volunteerId, skillName, xpGained).catch(() => {});

    return { entry: toEntryResponse(entry) };
  }

  async setStatus(entryId: string, dto: SetHourEntryStatusDto, userId: string) {
    if (dto.status !== HourEntryStatus.VERIFIED && dto.status !== HourEntryStatus.REJECTED) {
      throw new BadRequestException({
        message: 'Status must be VERIFIED or REJECTED',
        code: 'VALIDATION',
      });
    }

    const entry = await this.prisma.hourEntry.findUnique({
      where: { id: entryId },
      include: { opportunity: true },
    });
    if (!entry) {
      throw new NotFoundException({ message: 'Hour entry not found', code: 'NOT_FOUND' });
    }
    if (entry.organizerId !== userId) {
      throw new ForbiddenException({
        message: 'Only the opportunity organizer can verify or reject this entry',
        code: 'FORBIDDEN',
      });
    }

    const updated = await this.prisma.hourEntry.update({
      where: { id: entryId },
      data: {
        status: dto.status,
        ...(dto.reviewerNote !== undefined && { reviewerNote: dto.reviewerNote }),
      },
    });

    if (dto.status === HourEntryStatus.VERIFIED) {
      this.badgesService.evaluate(entry.volunteerId).catch(() => {});
      this.challengesService.updateProgress(entry.volunteerId).catch(() => {});
    }

    return { entry: toEntryResponse(updated) };
  }

  async list(query: ListHoursQueryDto) {
    const limit = Math.min(query.limit ?? 20, 100);
    const where: Record<string, unknown> = {};
    if (query.volunteerId) where.volunteerId = query.volunteerId;
    if (query.opportunityId) where.opportunityId = query.opportunityId;
    if (query.status) where.status = query.status;

    const cursor = query.cursor && query.cursor.trim() ? { id: query.cursor } : undefined;

    const rows = await this.prisma.hourEntry.findMany({
      where,
      orderBy: { date: 'desc' },
      take: limit + 1,
      cursor: cursor ?? undefined,
    });

    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit).map(toEntryResponse);
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].id : null;

    return { items, nextCursor };
  }
}
