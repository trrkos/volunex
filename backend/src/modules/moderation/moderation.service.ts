import {
  ForbiddenException,
  NotFoundException,
  Injectable,
} from '@nestjs/common';
import {
  ModerationReportStatus,
  ModerationTargetType,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AUDIT_EVENT } from '../audit/audit.constants';
import { EventBusService } from '../../common/event-bus/event-bus.service';
import type { SetModerationStatusDto } from './dto/set-moderation-status.dto';
import type { ListModerationQueryDto } from './dto/list-moderation-query.dto';
import type { CreateModerationReportDto } from './dto/create-moderation-report.dto';

export interface ModerationReportHistoryEntryResponse {
  id: string;
  reportId: string;
  actorId: string;
  actorName: string | null;
  action: string;
  fromStatus: string | null;
  toStatus: string | null;
  note: string | null;
  createdAt: string;
}

export interface ModerationReportResponse {
  id: string;
  status: string;
  targetType: string;
  targetId: string;
  targetLabel: string | null;
  reason: string;
  details: string | null;
  reporterId: string | null;
  assignedToUserId: string | null;
  createdAt: string;
  updatedAt: string;
  lastActionNote: string | null;
  history: ModerationReportHistoryEntryResponse[];
}

function toReportResponse(row: {
  id: string;
  status: ModerationReportStatus;
  targetType: ModerationTargetType;
  targetId: string;
  targetLabel: string | null;
  reason: string;
  details: string | null;
  reporterId: string | null;
  assignedToUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
  lastActionNote: string | null;
  history: Array<{
    id: string;
    reportId: string;
    actorId: string;
    actorName: string | null;
    action: string;
    fromStatus: ModerationReportStatus | null;
    toStatus: ModerationReportStatus | null;
    note: string | null;
    createdAt: Date;
  }>;
}): ModerationReportResponse {
  return {
    id: row.id,
    status: row.status,
    targetType: row.targetType,
    targetId: row.targetId,
    targetLabel: row.targetLabel,
    reason: row.reason,
    details: row.details,
    reporterId: row.reporterId,
    assignedToUserId: row.assignedToUserId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    lastActionNote: row.lastActionNote,
    history: row.history.map((h) => ({
      id: h.id,
      reportId: h.reportId,
      actorId: h.actorId,
      actorName: h.actorName,
      action: h.action,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      note: h.note,
      createdAt: h.createdAt.toISOString(),
    })),
  };
}

@Injectable()
export class ModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: EventBusService,
  ) {}

  async list(query: ListModerationQueryDto) {
    const limit = Math.min(query.limit ?? 20, 100);
    const where: {
      status?: ModerationReportStatus;
      targetType?: ModerationTargetType;
      assignedToUserId?: string | null;
    } = {};
    if (query.status) where.status = query.status;
    if (query.targetType) where.targetType = query.targetType;
    if (query.assignedToUserId !== undefined) {
      where.assignedToUserId = query.assignedToUserId || null;
    }

    const cursor =
      query.cursor && query.cursor.trim() ? { id: query.cursor } : undefined;

    const rows = await this.prisma.moderationReport.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      ...(cursor && { cursor }),
      include: {
        history: { orderBy: { createdAt: 'asc' } },
      },
    });

    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit).map(toReportResponse);
    const nextCursor =
      hasMore && items.length > 0 ? items[items.length - 1].id : null;

    return { items, nextCursor };
  }

  async listForReporter(reporterId: string, query: ListModerationQueryDto) {
    const limit = Math.min(query.limit ?? 20, 100);
    const cursor =
      query.cursor && query.cursor.trim() ? { id: query.cursor } : undefined;

    const rows = await this.prisma.moderationReport.findMany({
      where: { reporterId },
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      ...(cursor && { cursor }),
      include: {
        history: { orderBy: { createdAt: 'asc' } },
      },
    });

    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit).map(toReportResponse);
    const nextCursor =
      hasMore && items.length > 0 ? items[items.length - 1].id : null;

    return { items, nextCursor };
  }

  async setStatus(id: string, dto: SetModerationStatusDto, userId: string) {
    const report = await this.prisma.moderationReport.findUnique({
      where: { id },
      include: { history: true },
    });
    if (!report) {
      throw new NotFoundException({
        message: 'Report not found',
        code: 'NOT_FOUND',
      });
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, name: true },
    });
    if (
      !user ||
      (user.role !== UserRole.MODERATOR && user.role !== UserRole.ADMIN)
    ) {
      throw new ForbiddenException({
        message: 'Only moderator or admin can change report status',
        code: 'FORBIDDEN',
      });
    }

    const now = new Date();
    const fromStatus = report.status;
    const toStatus = dto.status;

    await this.prisma.$transaction([
      this.prisma.moderationReport.update({
        where: { id },
        data: {
          status: toStatus,
          ...(dto.note !== undefined && { lastActionNote: dto.note }),
          updatedAt: now,
          assignedToUserId:
            toStatus === ModerationReportStatus.IN_REVIEW
              ? report.assignedToUserId ?? userId
              : report.assignedToUserId,
        },
      }),
      this.prisma.moderationReportHistoryEntry.create({
        data: {
          reportId: id,
          actorId: userId,
          actorName: user.name ?? null,
          action: toStatus,
          fromStatus,
          toStatus,
          note: dto.note ?? null,
          createdAt: now,
        },
      }),
    ]);

    const withHistory = await this.prisma.moderationReport.findUnique({
      where: { id },
      include: { history: { orderBy: { createdAt: 'asc' } } },
    });
    await this.eventBus.publish(AUDIT_EVENT, {
      actorId: userId,
      actorRole: user.role,
      action: 'MODERATION_SET_STATUS',
      targetType: 'MODERATION_REPORT',
      targetId: id,
      details: { fromStatus, toStatus, note: dto.note },
    });
    return { report: toReportResponse(withHistory!) };
  }

  async assign(id: string, assignedToUserId: string | null, userId: string) {
    const report = await this.prisma.moderationReport.findUnique({
      where: { id },
    });
    if (!report) {
      throw new NotFoundException({
        message: 'Report not found',
        code: 'NOT_FOUND',
      });
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, name: true },
    });
    if (
      !user ||
      (user.role !== UserRole.MODERATOR && user.role !== UserRole.ADMIN)
    ) {
      throw new ForbiddenException({
        message: 'Only moderator or admin can assign reports',
        code: 'FORBIDDEN',
      });
    }

    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.moderationReport.update({
        where: { id },
        data: { assignedToUserId, updatedAt: now },
      }),
      this.prisma.moderationReportHistoryEntry.create({
        data: {
          reportId: id,
          actorId: userId,
          actorName: user.name ?? null,
          action: 'ASSIGNED',
          note: assignedToUserId,
          createdAt: now,
        },
      }),
    ]);

    const withHistory = await this.prisma.moderationReport.findUnique({
      where: { id },
      include: { history: { orderBy: { createdAt: 'asc' } } },
    });
    return { report: toReportResponse(withHistory!) };
  }

  async create(reporterId: string, dto: CreateModerationReportDto) {
    const now = new Date();
    const report = await this.prisma.moderationReport.create({
      data: {
        status: ModerationReportStatus.OPEN,
        targetType: dto.targetType,
        targetId: dto.targetId,
        targetLabel: dto.targetLabel ?? null,
        reason: dto.reason,
        details: dto.details ?? null,
        reporterId,
        createdAt: now,
        updatedAt: now,
      },
    });
    const withHistory = await this.prisma.moderationReport.findUnique({
      where: { id: report.id },
      include: { history: { orderBy: { createdAt: 'asc' } } },
    });
    return { report: toReportResponse(withHistory!) };
  }
}
