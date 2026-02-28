import { Injectable } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { TrackEventDto } from './dto/track-event.dto';
import type { ListProductEventsQueryDto } from './dto/list-product-events-query.dto';

export interface ProductEventResponse {
  id: string;
  name: string;
  actorId: string | null;
  actorRole: string | null;
  occurredAt: string;
  props: Record<string, unknown> | null;
}

function toResponse(row: {
  id: string;
  name: string;
  actorId: string | null;
  actorRole: unknown;
  occurredAt: Date;
  props: unknown;
}): ProductEventResponse {
  return {
    id: row.id,
    name: row.name,
    actorId: row.actorId,
    actorRole: row.actorRole as string | null,
    occurredAt: row.occurredAt.toISOString(),
    props: row.props as Record<string, unknown> | null,
  };
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async track(
    dto: TrackEventDto,
    userId?: string | null,
    userRole?: string | null,
  ) {
    const occurredAt = dto.occurredAt
      ? new Date(dto.occurredAt)
      : new Date();
    const event = await this.prisma.productEvent.create({
      data: {
        name: dto.name,
        actorId: userId ?? null,
        actorRole: (userRole as UserRole) ?? null,
        occurredAt,
        props: (dto.props ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
    return { event: toResponse(event) };
  }

  async list(query: ListProductEventsQueryDto) {
    const limit = Math.min(query.limit ?? 20, 100);
    const where: { name?: string; actorId?: string | null } = {};
    if (query.name) where.name = query.name;
    if (query.actorId !== undefined) where.actorId = query.actorId || null;

    const cursor =
      query.cursor && query.cursor.trim() ? { id: query.cursor } : undefined;

    const rows = await this.prisma.productEvent.findMany({
      where,
      orderBy: { occurredAt: 'desc' },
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
