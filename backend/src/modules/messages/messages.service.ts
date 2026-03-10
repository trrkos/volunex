import { ForbiddenException, NotFoundException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EventBusService } from '../../common/event-bus/event-bus.service';
import type { SendMessageDto } from './dto/send-message.dto';
import type { ListMessagesQueryDto } from './dto/list-messages.dto';

export interface MessageResponse {
  id: string;
  senderId: string;
  text: string;
  timestamp: string;
  isSystem?: boolean;
  attachments?: unknown[];
}

function toMessageResponse(row: {
  id: string;
  senderId: string;
  text: string;
  isSystem: boolean;
  createdAt: Date;
}): MessageResponse {
  return {
    id: row.id,
    senderId: row.senderId,
    text: row.text,
    timestamp: row.createdAt.toISOString(),
    isSystem: row.isSystem || undefined,
  };
}

@Injectable()
export class MessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: EventBusService,
  ) {}

  private async assertParticipant(conversationId: string, userId: string) {
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
    });
    if (!conv) {
      throw new NotFoundException({ message: 'Conversation not found', code: 'NOT_FOUND' });
    }
    if (conv.volunteerId !== userId && conv.organizerId !== userId) {
      throw new ForbiddenException({ message: 'Forbidden', code: 'FORBIDDEN' });
    }
    return conv;
  }

  async send(conversationId: string, senderId: string, dto: SendMessageDto) {
    await this.assertParticipant(conversationId, senderId);

    const [message] = await this.prisma.$transaction([
      this.prisma.message.create({
        data: {
          conversationId,
          senderId,
          text: dto.text,
          isSystem: false,
        },
      }),
      this.prisma.conversationRead.upsert({
        where: {
          conversationId_userId: { conversationId, userId: senderId },
        },
        create: {
          conversationId,
          userId: senderId,
          readAt: new Date(),
        },
        update: { readAt: new Date() },
      }),
    ]);

    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    const payload = toMessageResponse(message);
    await this.eventBus.publish('chat.message.created', {
      conversationId,
      message: payload,
    });

    return { message: payload };
  }

  async list(conversationId: string, userId: string, query: ListMessagesQueryDto) {
    await this.assertParticipant(conversationId, userId);

    const limit = Math.min(query.limit ?? 50, 100);
    const cursor =
      query.cursor && query.cursor.trim()
        ? { id: query.cursor }
        : undefined;

    const rows = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      cursor: cursor ?? undefined,
    });

    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit).map(toMessageResponse).reverse();
    const nextCursor = hasMore && items.length > 0 ? items[0].id : null;

    return { items, nextCursor };
  }

  async markRead(conversationId: string, userId: string) {
    await this.assertParticipant(conversationId, userId);

    await this.prisma.conversationRead.upsert({
      where: {
        conversationId_userId: { conversationId, userId },
      },
      create: {
        conversationId,
        userId,
        readAt: new Date(),
      },
      update: { readAt: new Date() },
    });

    return { ok: true };
  }
}
