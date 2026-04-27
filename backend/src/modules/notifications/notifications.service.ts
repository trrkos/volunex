import { ForbiddenException, NotFoundException, Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { EventBusService } from '../../common/event-bus/event-bus.service';
import { MailService } from '../mail/mail.service';
import { EmailLogService, EMAIL_LOG_TYPE } from '../digest/email-log.service';
import { TelegramService } from './telegram.service';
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
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: EventBusService,
    private readonly mail: MailService,
    private readonly emailLog: EmailLogService,
    private readonly telegram: TelegramService,
  ) {}

  onModuleInit(): void {
    this.eventBus.subscribe('application.created', (payload: unknown) => {
      void this.safeHandleApplicationCreated(
        payload as { applicationId?: string; organizerId: string; opportunityId: string; opportunityTitle: string },
      );
    });
  }

  /** Wrapper that catches all errors so EventBus callback never produces an unhandled rejection. */
  private async safeHandleApplicationCreated(p: {
    applicationId?: string;
    organizerId: string;
    opportunityId: string;
    opportunityTitle: string;
    organizerEmail?: string;
  }): Promise<void> {
    try {
      await this.handleApplicationCreated(p);
    } catch (err) {
      this.logger.error(
        `handleApplicationCreated failed for opportunity ${p.opportunityId}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private async handleApplicationCreated(p: {
    applicationId?: string;
    organizerId: string;
    opportunityId: string;
    opportunityTitle: string;
    organizerEmail?: string;
  }): Promise<void> {
    const title = `Новый отклик на «${p.opportunityTitle}»`;
    const link = `/org/opportunities/${p.opportunityId}/applicants`;

    // 1. Save to DB + push via WebSocket (EventBus → NotificationsGateway)
    await this.create({ userId: p.organizerId, type: NotificationType.NEW_APPLICATION, title, link });

    // 2. Email — optional; MailService is a no-op when SMTP_HOST is not configured
    let email = p.organizerEmail;
    if (!email) {
      const organizer = await this.prisma.user.findUnique({
        where: { id: p.organizerId },
        select: { email: true },
      });
      email = organizer?.email;
    }
    if (email) {
      const ok = await this.mail.sendEmail(
        email,
        `Новый отклик на «${p.opportunityTitle}»`,
        `<p>На вашу возможность <b>${p.opportunityTitle}</b> подан новый отклик.</p>
         <p><a href="${link}">Просмотреть заявки</a></p>`,
      );
      if (ok && p.applicationId) {
        await this.emailLog.logEmail(p.organizerId, EMAIL_LOG_TYPE.NEW_APPLICATION, p.applicationId);
      }
    }

    // 3. Telegram — optional; TelegramService is a no-op when TELEGRAM_BOT_TOKEN is not configured
    void this.telegram.sendMessage(
      `📩 <b>Новый отклик</b>\nВозможность: ${p.opportunityTitle}\nОрганизатор ID: ${p.organizerId}`,
    );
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

  async sendCrisisAlert(userId: string, crisis: any): Promise<void> {
    await this.create({
      userId,
      type: NotificationType.CRISIS_ALERT,
      title: `Срочный вызов: ${crisis.title}`,
      body: `Требуется помощь (${crisis.severity}). Кризис: ${crisis.title}`,
      link: `/crisis/${crisis.id}`,
    });

    await this.eventBus.publish('crisis.alert', {
      userId,
      message: `Требуется помощь: ${crisis.title} (${crisis.severity})`,
      crisisId: crisis.id,
      severity: crisis.severity,
    });

    if (this.telegram.isConfigured()) {
      void this.telegram.sendMessage(
        `🚨 <b>Срочный кризис!</b>\n${crisis.title} (${crisis.severity})\nТребуется немедленная помощь!`,
      );
    }
  }

  async sendMissionUpdate(crisisId: string, mission: any): Promise<void> {
    await this.eventBus.publish('mission.update', {
      crisisId,
      message: `Миссия обновлена: ${mission.title} — ${mission.status}`,
      missionId: mission.id,
    });
  }

  async sendWaitlistConfirmation(
    userId: string,
    opportunity: { id: string; title: string },
    position: number,
  ): Promise<void> {
    await this.create({
      userId,
      type: NotificationType.APPLICATION_STATUS_CHANGED,
      title: `Вы #${position} в очереди ожидания`,
      body: `Вы добавлены в список ожидания для «${opportunity.title}». Вы #${position} в очереди.`,
      link: `/opportunities/${opportunity.id}`,
    });
  }

  async sendWaitlistPromotion(
    userId: string,
    opportunity: { id: string; title: string },
  ): Promise<void> {
    await this.create({
      userId,
      type: NotificationType.APPLICATION_STATUS_CHANGED,
      title: `Место освободилось в «${opportunity.title}»!`,
      body: `Отличная новость! Место освободилось для «${opportunity.title}». У вас 24 часа, чтобы подтвердить участие.`,
      link: `/opportunities/${opportunity.id}`,
    });
  }
}
