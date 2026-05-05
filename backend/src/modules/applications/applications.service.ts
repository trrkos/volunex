import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  Injectable,
} from '@nestjs/common';
import { ApplicationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { EventBusService } from '../../common/event-bus/event-bus.service';
import { MlService } from '../ml/ml.service';
import { BadgesService } from '../badges/badges.service';
import { StreakService } from '../../streak/streak.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CalendarService } from '../calendar/calendar.service';
import { ChallengesService } from '../challenges/challenges.service';
import type { ApplyDto } from './dto/apply.dto';
import type { UpdateStatusDto } from './dto/update-status.dto';
import type { ListApplicationsQueryDto } from './dto/list-applications.dto';

/** API-facing Application (matches frontend Application) */
export interface ApplicationResponse {
  id: string;
  opportunityId: string;
  volunteerId: string;
  status: string;
  appliedDate: string;
  createdAt?: string;
  method?: string;
  form?: Record<string, unknown>;
  volunteerName?: string;
  mlScore?: number | null;
  mlReasons?: string[];
  waitlistPosition?: number | null;
}

/** API-facing Message (matches frontend Message) */
export interface MessageResponse {
  id: string;
  senderId: string;
  text: string;
  timestamp: string;
  isSystem?: boolean;
  attachments?: unknown[];
}

/** API-facing Conversation (matches frontend Conversation) */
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

function toApplicationResponse(
  row: {
    id: string;
    opportunityId: string;
    volunteerId: string;
    status: ApplicationStatus;
    appliedDate: Date;
    method: string | null;
    formPayload: unknown;
    waitlistPosition?: number | null;
    createdAt: Date | null;
    volunteer?: { name: string } | null;
  },
  ml?: { score: number; reasons: string[] },
): ApplicationResponse {
  return {
    id: row.id,
    opportunityId: row.opportunityId,
    volunteerId: row.volunteerId,
    status: row.status,
    appliedDate: row.appliedDate.toISOString().slice(0, 10),
    createdAt: row.createdAt?.toISOString(),
    method: row.method ?? undefined,
    form: (row.formPayload as Record<string, unknown>) ?? undefined,
    volunteerName: row.volunteer?.name,
    mlScore: ml?.score ?? null,
    mlReasons: ml?.reasons ?? [],
    waitlistPosition: row.waitlistPosition ?? null,
  };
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

function toConversationResponse(
  conv: {
    id: string;
    applicationId: string;
    volunteerId: string;
    organizerId: string;
    opportunityId: string;
    application: { status: ApplicationStatus };
    volunteer: { name: string; avatar: string | null };
    organizer: { name: string; avatar: string | null };
    opportunity: { title: string };
    messages: Array<{ id: string; senderId: string; text: string; isSystem: boolean; createdAt: Date }>;
  },
  unread: boolean,
): ConversationResponse {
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

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: EventBusService,
    private readonly mlService: MlService,
    private readonly badgesService: BadgesService,
    private readonly streakService: StreakService,
    private readonly notificationsService: NotificationsService,
    private readonly calendarService: CalendarService,
    private readonly challengesService: ChallengesService,
  ) {}

  async apply(volunteerId: string, opportunityId: string, dto: ApplyDto) {
    const opportunity = await this.prisma.opportunity.findUnique({
      where: { id: opportunityId },
      include: { organizer: true },
    });
    if (!opportunity) {
      throw new NotFoundException({ message: 'Opportunity not found', code: 'NOT_FOUND' });
    }
    if (opportunity.isHidden) {
      throw new NotFoundException({ message: 'Opportunity not found', code: 'NOT_FOUND' });
    }
    if (opportunity.isClosed) {
      throw new BadRequestException({
        message: 'This opportunity is no longer accepting applications',
        code: 'VALIDATION',
      });
    }
    const existing = await this.prisma.application.findUnique({
      where: {
        opportunityId_volunteerId: { opportunityId, volunteerId },
      },
    });
    if (existing) {
      throw new ConflictException({
        message: 'You have already applied to this opportunity',
        code: 'CONFLICT',
      });
    }

    const approvedCount = await this.prisma.application.count({
      where: { opportunityId, status: ApplicationStatus.APPROVED },
    });

    if (opportunity.spotsTotal && approvedCount >= opportunity.spotsTotal) {
      const waitlistCount = await this.prisma.application.count({
        where: { opportunityId, status: ApplicationStatus.WAITLISTED },
      });
      const position = waitlistCount + 1;
      const application = await this.prisma.application.create({
        data: {
          opportunityId,
          volunteerId,
          status: ApplicationStatus.WAITLISTED,
          appliedDate: new Date(),
          method: dto.method,
          formPayload: (dto.form ?? undefined) as object | undefined,
          waitlistPosition: position,
        },
        include: { volunteer: { select: { name: true } } },
      });

      this.notificationsService
        .sendWaitlistConfirmation(volunteerId, opportunity, position)
        .catch(() => {});

      return {
        application: toApplicationResponse(application),
        conversation: null,
      };
    }

    if (!dto.force) {
      const conflict = await this.calendarService.checkConflict(volunteerId, opportunityId);
      if (conflict.hasConflict) {
        return {
          warning: true,
          message: `You already have "${conflict.conflictingOpportunity!.title}" at the same time. Apply anyway?`,
          conflictingOpportunity: conflict.conflictingOpportunity,
        };
      }
    }

    const application = await this.prisma.application.create({
      data: {
        opportunityId,
        volunteerId,
        status: ApplicationStatus.PENDING,
        appliedDate: new Date(),
        method: dto.method,
        formPayload: (dto.form ?? undefined) as object | undefined,
      },
      include: { volunteer: { select: { name: true } } },
    });

    const conversation = await this.prisma.conversation.create({
      data: {
        applicationId: application.id,
        volunteerId,
        organizerId: opportunity.organizerId,
        opportunityId,
      },
      include: {
        application: true,
        volunteer: { select: { name: true, avatar: true } },
        organizer: { select: { name: true, avatar: true } },
        opportunity: { select: { title: true } },
        messages: true,
      },
    });

    await this.eventBus.publish('application.created', {
      applicationId: application.id,
      opportunityId,
      organizerId: opportunity.organizerId,
      opportunityTitle: opportunity.title,
    });

    this.badgesService.evaluate(volunteerId).catch(() => {});
    this.streakService.recordActivity(volunteerId, 'application_submitted').catch(() => {});

    return {
      application: toApplicationResponse(application),
      conversation: toConversationResponse(conversation, false),
    };
  }

  async cancel(applicationId: string, userId: string) {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
    });
    if (!application) {
      throw new NotFoundException({ message: 'Application not found', code: 'NOT_FOUND' });
    }
    if (application.volunteerId !== userId) {
      throw new ForbiddenException({ message: 'Only the volunteer can cancel this application', code: 'FORBIDDEN' });
    }
    if (
      application.status !== ApplicationStatus.PENDING &&
      application.status !== ApplicationStatus.WAITLISTED
    ) {
      throw new BadRequestException({
        message: 'Only pending or waitlisted applications can be cancelled',
        code: 'VALIDATION',
      });
    }
    await this.prisma.application.update({
      where: { id: applicationId },
      data: { status: ApplicationStatus.REJECTED },
    });
    return { applicationId };
  }

  async ensureConversation(applicationId: string, userId: string) {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        opportunity: true,
        conversation: {
          include: {
            application: true,
            volunteer: { select: { name: true, avatar: true } },
            organizer: { select: { name: true, avatar: true } },
            opportunity: { select: { title: true } },
            messages: { orderBy: { createdAt: 'asc' } },
          },
        },
      },
    });
    if (!application) {
      throw new NotFoundException({ message: 'Application not found', code: 'NOT_FOUND' });
    }
    const isParticipant = application.volunteerId === userId || application.opportunity.organizerId === userId;
    if (!isParticipant) {
      throw new ForbiddenException({ message: 'Forbidden', code: 'FORBIDDEN' });
    }

    const conversation =
      application.conversation ??
      (await this.prisma.conversation.create({
        data: {
          applicationId,
          volunteerId: application.volunteerId,
          organizerId: application.opportunity.organizerId,
          opportunityId: application.opportunityId,
        },
        include: {
          application: true,
          volunteer: { select: { name: true, avatar: true } },
          organizer: { select: { name: true, avatar: true } },
          opportunity: { select: { title: true } },
          messages: { orderBy: { createdAt: 'asc' } },
        },
      }));

    return {
      conversation: toConversationResponse(conversation, false),
    };
  }

  async updateStatus(applicationId: string, dto: UpdateStatusDto, userId: string) {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        opportunity: true,
        conversation: {
          include: {
            volunteer: { select: { name: true, avatar: true } },
            organizer: { select: { name: true, avatar: true } },
            opportunity: { select: { title: true } },
            messages: true,
            application: true,
          },
        },
      },
    });
    if (!application) {
      throw new NotFoundException({ message: 'Application not found', code: 'NOT_FOUND' });
    }

    const isOrganizer = application.opportunity.organizerId === userId;
    const isOrgMember = await this.prisma.orgMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: application.opportunity.organizationId,
          userId,
        },
      },
    });
    if (!isOrganizer && !isOrgMember) {
      throw new ForbiddenException({
        message: 'Only the organizer or org member can update this application',
        code: 'FORBIDDEN',
      });
    }

    const from = application.status;
    const to = dto.status;
    const validTransitions: [ApplicationStatus, ApplicationStatus][] = [
      [ApplicationStatus.PENDING, ApplicationStatus.APPROVED],
      [ApplicationStatus.PENDING, ApplicationStatus.REJECTED],
      [ApplicationStatus.APPROVED, ApplicationStatus.COMPLETED],
      [ApplicationStatus.WAITLISTED, ApplicationStatus.PENDING],
    ];
    const valid = validTransitions.some(([a, b]) => a === from && b === to);
    if (!valid) {
      throw new BadRequestException({
        message: `Invalid status transition from ${from} to ${to}`,
        code: 'VALIDATION',
      });
    }

    const statusText: Record<ApplicationStatus, string> = {
      [ApplicationStatus.APPROVED]: 'Application approved',
      [ApplicationStatus.REJECTED]: 'Application rejected',
      [ApplicationStatus.COMPLETED]: 'Application completed',
      [ApplicationStatus.PENDING]: 'Application pending',
      [ApplicationStatus.WAITLISTED]: 'Added to waitlist',
    };
    const systemText = statusText[to] ?? `Status changed to ${to}`;

    const existingConversationId = application.conversation?.id ?? null;

    const [updatedApp, systemMessage, conversationId] = await this.prisma.$transaction(async (tx) => {
      const app = await tx.application.update({
        where: { id: applicationId },
        data: {
          status: to,
          ...(to === ApplicationStatus.PENDING ? { waitlistPosition: null } : {}),
          ...(to === ApplicationStatus.COMPLETED ? { completedAt: new Date() } : {}),
        },
        include: { volunteer: { select: { name: true } } },
      });
      if (to === ApplicationStatus.APPROVED) {
        await tx.opportunity.update({
          where: { id: application.opportunityId },
          data: { spotsFilled: { increment: 1 } },
        });
      }
      const conversation = existingConversationId
        ? { id: existingConversationId }
        : await tx.conversation.create({
            data: {
              applicationId,
              volunteerId: application.volunteerId,
              organizerId: application.opportunity.organizerId,
              opportunityId: application.opportunityId,
            },
          });
      const msg = await tx.message.create({
        data: {
          conversationId: conversation.id,
          senderId: userId,
          text: systemText,
          isSystem: true,
        },
      });
      return [app, msg, conversation.id] as const;
    });

    if (to === ApplicationStatus.APPROVED) {
      this.badgesService.evaluate(application.volunteerId).catch(() => {});
    }

    if (to === ApplicationStatus.COMPLETED) {
      this.challengesService.updateProgress(application.volunteerId).catch(() => {});
    }

    if (to === ApplicationStatus.REJECTED || to === ApplicationStatus.COMPLETED) {
      void this.promoteFirstWaitlisted(application.opportunityId);
    }

    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        application: true,
        volunteer: { select: { name: true, avatar: true } },
        organizer: { select: { name: true, avatar: true } },
        opportunity: { select: { title: true } },
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!conv) {
      throw new NotFoundException({ message: 'Conversation not found', code: 'NOT_FOUND' });
    }

    return {
      application: toApplicationResponse(updatedApp),
      conversation: toConversationResponse(conv, false),
      systemMessage: toMessageResponse(systemMessage),
    };
  }

  private async promoteFirstWaitlisted(opportunityId: string): Promise<void> {
    const first = await this.prisma.application.findFirst({
      where: { opportunityId, status: ApplicationStatus.WAITLISTED },
      orderBy: { waitlistPosition: 'asc' },
      include: { opportunity: true },
    });
    if (!first) return;

    await this.prisma.$transaction(async (tx) => {
      await tx.application.update({
        where: { id: first.id },
        data: { status: ApplicationStatus.PENDING, waitlistPosition: null },
      });

      const remaining = await tx.application.findMany({
        where: { opportunityId, status: ApplicationStatus.WAITLISTED },
        orderBy: { waitlistPosition: 'asc' },
      });
      for (let i = 0; i < remaining.length; i++) {
        await tx.application.update({
          where: { id: remaining[i].id },
          data: { waitlistPosition: i + 1 },
        });
      }

      const existingConv = await tx.conversation.findFirst({
        where: { applicationId: first.id },
      });
      if (!existingConv) {
        await tx.conversation.create({
          data: {
            applicationId: first.id,
            volunteerId: first.volunteerId,
            organizerId: first.opportunity.organizerId,
            opportunityId,
          },
        });
      }
    });

    this.notificationsService
      .sendWaitlistPromotion(first.volunteerId, first.opportunity)
      .catch(() => {});
  }

  async list(query: ListApplicationsQueryDto) {
    const limit = Math.min(query.limit ?? 20, 100);
    const where: Record<string, unknown> = {};
    if (query.volunteerId) where.volunteerId = query.volunteerId;
    if (query.organizerId) {
      where.opportunity = { organizerId: query.organizerId };
    }
    if (query.opportunityId) where.opportunityId = query.opportunityId;
    if (query.status) where.status = query.status;

    const cursor = query.cursor && query.cursor.trim() ? { id: query.cursor } : undefined;
    const rows = await this.prisma.application.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      cursor: cursor ?? undefined,
      include: {
        volunteer: { select: { name: true, city: true, bio: true, skills: true } },
        opportunity: {
          select: {
            id: true,
            title: true,
            description: true,
            location: true,
            category: true,
            tags: true,
          },
        },
      },
    });

    let items: ApplicationResponse[];
    const slice = rows.slice(0, limit);

    if (query.opportunityId && slice.length > 0 && slice[0].opportunity) {
      const opportunity = slice[0].opportunity as {
        id: string;
        title: string;
        description: string;
        location: string | null;
        category: string;
        tags: string[];
      };
      const volunteerIds = [...new Set(slice.map((r) => r.volunteerId))];
      const pastCategoriesByUser = await this.prisma.application.findMany({
        where: { volunteerId: { in: volunteerIds } },
        select: { volunteerId: true, opportunity: { select: { category: true } } },
      });
      const categoriesByUser = new Map<string, string[]>();
      for (const a of pastCategoriesByUser) {
        const cat = a.opportunity?.category;
        if (!cat) continue;
        const arr = categoriesByUser.get(a.volunteerId) ?? [];
        if (!arr.includes(cat)) arr.push(cat);
        categoriesByUser.set(a.volunteerId, arr);
      }

      const candidates = slice.map((r) => ({
        applicationId: r.id,
        userId: r.volunteerId,
        city: (r.volunteer as { city?: string | null })?.city?.trim() ?? undefined,
        categories: categoriesByUser.get(r.volunteerId) ?? [],
        skills: (r.volunteer as { skills?: string[] })?.skills ?? [],
        bio: (r.volunteer as { bio?: string | null })?.bio ?? undefined,
      }));

      const mlMatches = await this.mlService.getCandidateMatches({
        opportunity: {
          id: opportunity.id,
          title: opportunity.title,
          description: opportunity.description,
          city: opportunity.location?.trim() || undefined,
          categories: opportunity.category ? [opportunity.category] : [],
          skills: opportunity.tags ?? [],
        },
        candidates,
      });

      const mlByAppId = new Map(mlMatches.map((m) => [m.applicationId, { score: m.score, reasons: m.reasons }]));
      const withMl = slice
        .map((r) => ({
          row: r,
          ml: mlByAppId.get(r.id),
        }))
        .sort((a, b) => {
          const sa = a.ml?.score ?? -1;
          const sb = b.ml?.score ?? -1;
          return sb - sa;
        });
      items = withMl.map(({ row, ml }) =>
        toApplicationResponse(row, ml ? { score: ml.score, reasons: ml.reasons } : undefined),
      );
    } else {
      items = slice.map((r) => toApplicationResponse(r));
    }

    const hasMore = rows.length > limit;
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].id : null;

    return { items, nextCursor };
  }
}
