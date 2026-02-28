import { Injectable, OnModuleInit } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AUDIT_EVENT } from './audit.constants';
import type { CreateAuditEventDto } from './dto/create-audit-event.dto';
import type { ListAuditQueryDto } from './dto/list-audit-query.dto';

export interface AuditEventResponse {
  id: string;
  actorId: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  details: Record<string, unknown> | null;
  createdAt: string;
}

function toResponse(row: {
  id: string;
  actorId: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId: string;
  details: unknown;
  createdAt: Date;
}): AuditEventResponse {
  return {
    id: row.id,
    actorId: row.actorId,
    actorRole: row.actorRole,
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    details: row.details as Record<string, unknown> | null,
    createdAt: row.createdAt.toISOString(),
  };
}

export type AuditEventPayload = {
  actorId: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId: string;
  details?: Record<string, unknown>;
};

@Injectable()
export class AuditService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  onModuleInit() {
    if (!this.eventEmitter) return;
    this.eventEmitter.on(
      AUDIT_EVENT,
      (payload: AuditEventPayload) => {
        this.create(payload).catch(() => {});
      },
    );
  }

  async create(dto: CreateAuditEventDto | AuditEventPayload) {
    const now = new Date();
    const row = await this.prisma.auditEvent.create({
      data: {
        actorId: dto.actorId,
        actorRole: dto.actorRole,
        action: dto.action,
        targetType: dto.targetType,
        targetId: dto.targetId,
        details: (dto.details !== undefined && dto.details !== null ? dto.details : undefined) as Prisma.InputJsonValue | undefined,
        createdAt: now,
      },
    });
    return toResponse(row);
  }

  async list(query: ListAuditQueryDto) {
    const limit = Math.min(query.limit ?? 20, 100);
    const where: { actorId?: string; targetType?: string; targetId?: string } =
      {};
    if (query.actorId) where.actorId = query.actorId;
    if (query.targetType) where.targetType = query.targetType;
    if (query.targetId) where.targetId = query.targetId;

    const cursor =
      query.cursor && query.cursor.trim() ? { id: query.cursor } : undefined;

    const rows = await this.prisma.auditEvent.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      ...(cursor && { cursor }),
    });

    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit).map(toResponse);
    const nextCursor =
      hasMore && items.length > 0 ? items[items.length - 1].id : null;

    return { items, nextCursor };
  }
}
