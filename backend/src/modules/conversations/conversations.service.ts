import { ForbiddenException, NotFoundException, Injectable } from '@nestjs/common';
import { OrgConversationState } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ListConversationsQueryDto } from './dto/list-conversations.dto';
import type { UpdateOrgMetaDto } from './dto/update-org-meta.dto';
import type { UpdateOrgAssignmentDto } from './dto/update-org-assignment.dto';

export interface MessageResponse {
  id: string;
  senderId: string;
  text: string;
  timestamp: string;
  isSystem?: boolean;
}

export interface ConversationResponse {
  id: string;
  applicationId: string;
  volunteerId: string;
  volunteerName: string;
  volunteerAvatar: string;
  organizerId: string;
  organizerName: string;
  organizerAvatar: string;
  opportunityId: string;
  opportunityTitle: string;
  applicationStatus: string;
  messages: MessageResponse[];
  unread: boolean;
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
export class ConversationsService {
  constructor(private readonly prisma: PrismaService) {}

  async listForUser(userId: string, query: ListConversationsQueryDto) {
    const limit = Math.min(query.limit ?? 20, 100);
    const where: Record<string, unknown> = {
      OR: [{ volunteerId: userId }, { organizerId: userId }],
    };
    if (query.opportunityId) where.opportunityId = query.opportunityId;
    if (query.volunteerId) where.volunteerId = query.volunteerId;
    if (query.organizerId) where.organizerId = query.organizerId;

    const cursor = query.cursor && query.cursor.trim() ? { id: query.cursor } : undefined;
    const rows = await this.prisma.conversation.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      take: limit + 1,
      cursor: cursor ?? undefined,
      include: {
        application: true,
        volunteer: { select: { name: true, avatar: true } },
        organizer: { select: { name: true, avatar: true } },
        opportunity: { select: { title: true } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
        reads: { where: { userId } },
      },
    });

    const hasMore = rows.length > limit;
    const items: ConversationResponse[] = rows.slice(0, limit).map((c) => {
      const read = c.reads[0];
      const lastMsg = c.messages[0];
      const unread =
        !read || (lastMsg ? new Date(lastMsg.createdAt) > new Date(read.readAt) : false);
      return {
        id: c.id,
        applicationId: c.applicationId,
        volunteerId: c.volunteerId,
        volunteerName: c.volunteer.name,
        volunteerAvatar: c.volunteer.avatar ?? '',
        organizerId: c.organizerId,
        organizerName: c.organizer.name,
        organizerAvatar: c.organizer.avatar ?? '',
        opportunityId: c.opportunityId,
        opportunityTitle: c.opportunity.title,
        applicationStatus: c.application.status,
        messages: c.messages.map(toMessageResponse).reverse(),
        unread,
      };
    });
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].id : null;
    return { items, nextCursor };
  }

  async findOne(conversationId: string, userId: string) {
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        application: true,
        volunteer: { select: { name: true, avatar: true } },
        organizer: { select: { name: true, avatar: true } },
        opportunity: { select: { title: true } },
        messages: { orderBy: { createdAt: 'asc' } },
        reads: { where: { userId } },
      },
    });
    if (!conv) {
      throw new NotFoundException({ message: 'Conversation not found', code: 'NOT_FOUND' });
    }
    if (conv.volunteerId !== userId && conv.organizerId !== userId) {
      throw new ForbiddenException({ message: 'Forbidden', code: 'FORBIDDEN' });
    }
    const read = conv.reads[0];
    const lastMsg = conv.messages[conv.messages.length - 1];
    const unread =
      !read || (lastMsg ? new Date(lastMsg.createdAt) > new Date(read.readAt) : false);
    return {
      id: conv.id,
      applicationId: conv.applicationId,
      volunteerId: conv.volunteerId,
      volunteerName: conv.volunteer.name,
      volunteerAvatar: conv.volunteer.avatar ?? '',
      organizerId: conv.organizerId,
      organizerName: conv.organizer.name,
      organizerAvatar: conv.organizer.avatar ?? '',
      opportunityId: conv.opportunityId,
      opportunityTitle: conv.opportunity.title,
      applicationStatus: conv.application.status,
      messages: conv.messages.map(toMessageResponse),
      unread,
    };
  }

  async updateOrgMeta(organizationId: string, conversationId: string, dto: UpdateOrgMetaDto, userId: string) {
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { opportunity: true },
    });
    if (!conv) {
      throw new NotFoundException({ message: 'Conversation not found', code: 'NOT_FOUND' });
    }
    if (conv.opportunity.organizationId !== organizationId) {
      throw new ForbiddenException({ message: 'Conversation does not belong to this organization', code: 'FORBIDDEN' });
    }
    const member = await this.prisma.orgMember.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
    });
    if (!member) {
      throw new ForbiddenException({ message: 'You are not a member of this organization', code: 'FORBIDDEN' });
    }

    const existing = await this.prisma.orgConversationMeta.findUnique({
      where: { conversationId },
    });
    const now = new Date();
    const meta = existing
      ? await this.prisma.orgConversationMeta.update({
          where: { conversationId },
          data: {
            ...(dto.state !== undefined && { state: dto.state }),
            ...(dto.internalNote !== undefined && { internalNote: dto.internalNote }),
            updatedAt: now,
            updatedByUserId: userId,
          },
        })
      : await this.prisma.orgConversationMeta.create({
          data: {
            organizationId,
            conversationId,
            state: dto.state ?? OrgConversationState.OPEN,
            internalNote: dto.internalNote,
            updatedAt: now,
            updatedByUserId: userId,
          },
        });

    return {
      meta: {
        id: meta.id,
        organizationId: meta.organizationId,
        conversationId: meta.conversationId,
        state: meta.state,
        internalNote: meta.internalNote ?? undefined,
        updatedAt: meta.updatedAt.toISOString(),
        updatedByUserId: meta.updatedByUserId,
      },
    };
  }

  async updateOrgAssignment(
    organizationId: string,
    conversationId: string,
    dto: UpdateOrgAssignmentDto,
    userId: string,
  ) {
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { opportunity: true },
    });
    if (!conv) {
      throw new NotFoundException({ message: 'Conversation not found', code: 'NOT_FOUND' });
    }
    if (conv.opportunity.organizationId !== organizationId) {
      throw new ForbiddenException({ message: 'Conversation does not belong to this organization', code: 'FORBIDDEN' });
    }
    const member = await this.prisma.orgMember.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
    });
    if (!member) {
      throw new ForbiddenException({ message: 'You are not a member of this organization', code: 'FORBIDDEN' });
    }

    const now = new Date();
    const existing = await this.prisma.orgConversationAssignment.findUnique({
      where: { conversationId },
    });
    const assignment = existing
      ? await this.prisma.orgConversationAssignment.update({
          where: { conversationId },
          data: {
            ...(dto.assignedToUserId !== undefined && {
              assignedToUserId: dto.assignedToUserId === null || dto.assignedToUserId === '' ? null : dto.assignedToUserId,
            }),
            ...(dto.slaDueAt !== undefined && {
              slaDueAt: dto.slaDueAt ? new Date(dto.slaDueAt) : null,
            }),
            ...(dto.priority !== undefined && { priority: dto.priority ?? null }),
          },
        })
      : await this.prisma.orgConversationAssignment.create({
          data: {
            organizationId,
            conversationId,
            assignedToUserId: dto.assignedToUserId ?? undefined,
            assignedByUserId: userId,
            assignedAt: now,
            slaDueAt: dto.slaDueAt ? new Date(dto.slaDueAt) : undefined,
            priority: dto.priority ?? undefined,
          },
        });

    return {
      assignment: {
        id: assignment.id,
        organizationId: assignment.organizationId,
        conversationId: assignment.conversationId,
        assignedToUserId: assignment.assignedToUserId ?? undefined,
        assignedByUserId: assignment.assignedByUserId,
        assignedAt: assignment.assignedAt.toISOString(),
        slaDueAt: assignment.slaDueAt?.toISOString(),
        priority: assignment.priority ?? undefined,
      },
    };
  }
}
