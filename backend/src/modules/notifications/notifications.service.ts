import { ForbiddenException, NotFoundException, Injectable, OnModuleInit } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { EventBusService } from '../../common/event-bus/event-bus.service';
import type { CreateNotificationDto } from './dto/create-notification.dto';
import type { ListNotificationsQueryDto } from './dto/list-notifications.dto';

export interface NotificationResponse {
  id: string;
  userId: string;
  type: string;
  title: string;
  body?: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

function toResponse(row: {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  createdAt: Date;
}): NotificationResponse {
  return {
    id: row.id,
    userId: row.userId,
    type: row.type,
    title: row.title,
    body: row.body ?? undefined,
    link: row.link ?? undefined,
    read: row.read,
    createdAt: row.createdAt.toISOString(),
  };
}

@Injectable()
export class NotificationsService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: EventBusService,
  ) {}

  onModuleInit(): void {
    this.eventBus.subscribe('application.created', (payload: unknown) => {
      void this.handleApplicationCreated(payload as { organizerId: string; opportunityId: string; opportunityTitle: string });
    });
  }

  private async handleApplicationCreated(p: { organizerId: string; opportunityId: string; opportunityTitle: string }): Promise<void> {
    const title = `Новый отклик на «${p.opportunityTitle}»`;
    const link = `/org/opportunities/${p.opportunityId}/applicants`;
    await this.create({
      userId: p.organizerId,
      type: NotificationType.NEW_APPLICATION,
      title,
      link,
    });
  }

  async create(dto: CreateNotificationDto): Promise<NotificationResponse> {
    const notification = await this.prisma.notification.create({
      data: {
        userId: dto.userId,
        type: dto.type,
        title: dto.title,
        body: dto.body,
        link: dto.link,
        createdAt: new Date(),
      },
    });
    const payload = toResponse(notification);
    await this.eventBus.publish('notification.created', {
      userId: dto.userId,
      notification: payload,
    });
    return payload;
  }

  async list(userId: string, query: ListNotificationsQueryDto) {
    const limit = Math.min(query.limit ?? 20, 100);
    const where: { userId: string; read?: boolean } = { userId };
    if (query.read !== undefined) where.read = query.read;

    const cursor =
      query.cursor && query.cursor.trim() ? { id: query.cursor } : undefined;

    const rows = await this.prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      cursor: cursor ?? undefined,
    });

    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit).map(toResponse);
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].id : null;

    return { items, nextCursor };
  }

  async markRead(id: string, userId: string): Promise<NotificationResponse> {
    const notification = await this.prisma.notification.findUnique({
      where: { id },
    });
    if (!notification) {
      throw new NotFoundException({ message: 'Notification not found', code: 'NOT_FOUND' });
    }
    if (notification.userId !== userId) {
      throw new ForbiddenException({ message: 'Forbidden', code: 'FORBIDDEN' });
    }
    const updated = await this.prisma.notification.update({
      where: { id },
      data: { read: true },
    });
    return toResponse(updated);
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true },
    });
    return { ok: true };
  }
}
