import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ApplicationStatus } from '@prisma/client';
import { ApplicationsService } from './applications.service';
import { PrismaService } from '../prisma/prisma.service';
import { EventBusService } from '../../common/event-bus/event-bus.service';
import { MlService } from '../ml/ml.service';
import { BadgesService } from '../badges/badges.service';
import { StreakService } from '../../streak/streak.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CalendarService } from '../calendar/calendar.service';
import { ChallengesService } from '../challenges/challenges.service';
import { ApplicationMethod } from '@prisma/client';

describe('ApplicationsService', () => {
  let service: ApplicationsService;
  let prisma: {
    opportunity: { findUnique: jest.Mock };
    application: { findUnique: jest.Mock; create: jest.Mock; update: jest.Mock; count: jest.Mock };
    conversation: { create: jest.Mock; findUnique: jest.Mock };
    orgMember: { findUnique: jest.Mock };
    $transaction: jest.Mock;
  };
  let eventBus: { publish: jest.Mock };
  let badgesService: { evaluate: jest.Mock };
  let streakService: { recordActivity: jest.Mock };

  const mockOpportunity = {
    id: 'opp-1',
    title: 'Test Opp',
    organizerId: 'org-1',
    organizationId: 'org-1',
    isHidden: false,
    isClosed: false,
    organizer: { id: 'org-1', name: 'Org' },
  };

  const mockApplication = {
    id: 'app-1',
    opportunityId: 'opp-1',
    volunteerId: 'vol-1',
    status: ApplicationStatus.PENDING,
    appliedDate: new Date(),
    method: ApplicationMethod.ONE_CLICK,
    formPayload: null,
    createdAt: new Date(),
    volunteer: { name: 'Volunteer' },
  };

  const mockConversation = {
    id: 'conv-1',
    applicationId: 'app-1',
    volunteerId: 'vol-1',
    organizerId: 'org-1',
    opportunityId: 'opp-1',
    application: { status: ApplicationStatus.PENDING },
    volunteer: { name: 'Vol', avatar: null },
    organizer: { name: 'Org', avatar: null },
    opportunity: { title: 'Test Opp' },
    messages: [],
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const opportunityFindUnique = jest.fn();
    const applicationFindUnique = jest.fn();
    const applicationCreate = jest.fn();
    const applicationUpdate = jest.fn();
    const applicationCount = jest.fn().mockResolvedValue(0);
    const conversationCreate = jest.fn();
    const conversationFindUnique = jest.fn();
    const orgMemberFindUnique = jest.fn();
    const updatedAppApproved = {
      ...mockApplication,
      status: ApplicationStatus.APPROVED,
      volunteer: { name: 'Volunteer' },
    };
    const systemMsg = { id: 'msg-1', senderId: 'org-1', text: 'Application approved', isSystem: true, createdAt: new Date() };
    const transactionMock = jest.fn().mockImplementation((fn: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        application: { update: jest.fn().mockResolvedValue(updatedAppApproved) },
        opportunity: { update: jest.fn().mockResolvedValue(undefined) },
        conversation: { create: jest.fn().mockResolvedValue({ id: 'conv-created' }) },
        message: { create: jest.fn().mockResolvedValue(systemMsg) },
      };
      return fn(tx);
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ApplicationsService,
        {
          provide: PrismaService,
          useValue: {
            opportunity: { findUnique: opportunityFindUnique },
            application: {
              findUnique: applicationFindUnique,
              create: applicationCreate,
              update: applicationUpdate,
              count: applicationCount,
            },
            conversation: {
              create: conversationCreate,
              findUnique: conversationFindUnique,
            },
            orgMember: { findUnique: orgMemberFindUnique },
            $transaction: transactionMock,
          },
        },
        {
          provide: EventBusService,
          useValue: { publish: jest.fn().mockResolvedValue(undefined) },
        },
        {
          provide: MlService,
          useValue: { getCandidateMatches: jest.fn().mockResolvedValue([]) },
        },
        {
          provide: BadgesService,
          useValue: { evaluate: jest.fn().mockResolvedValue(undefined) },
        },
        {
          provide: StreakService,
          useValue: { recordActivity: jest.fn().mockResolvedValue(undefined) },
        },
        {
          provide: NotificationsService,
          useValue: {
            sendWaitlistConfirmation: jest.fn().mockResolvedValue(undefined),
            sendWaitlistPromotion: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: CalendarService,
          useValue: {
            checkConflict: jest.fn().mockResolvedValue({ hasConflict: false }),
          },
        },
        {
          provide: ChallengesService,
          useValue: {
            updateProgress: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    service = module.get(ApplicationsService);
    prisma = module.get(PrismaService) as unknown as typeof prisma;
    eventBus = module.get(EventBusService) as unknown as typeof eventBus;
    badgesService = module.get(BadgesService) as unknown as typeof badgesService;
    streakService = module.get(StreakService) as unknown as typeof streakService;
  });

  describe('apply()', () => {
    it('creates application with status PENDING', async () => {
      (prisma.opportunity.findUnique as jest.Mock).mockResolvedValue(mockOpportunity);
      (prisma.application.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.application.create as jest.Mock).mockResolvedValue({
        ...mockApplication,
        id: 'app-new',
      });
      (prisma.conversation.create as jest.Mock).mockResolvedValue({
        ...mockConversation,
        applicationId: 'app-new',
      });

      const result = await service.apply('vol-1', 'opp-1', {
        method: ApplicationMethod.ONE_CLICK,
      });

      expect(result.application).toBeDefined();
      expect(result.application!.status).toBe(ApplicationStatus.PENDING);
      expect(result.conversation).toBeDefined();
      expect(prisma.application.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            opportunityId: 'opp-1',
            volunteerId: 'vol-1',
            status: ApplicationStatus.PENDING,
          }),
        }),
      );
      expect(eventBus.publish).toHaveBeenCalledWith('application.created', expect.any(Object));
      expect(badgesService.evaluate).toHaveBeenCalledWith('vol-1');
      expect(streakService.recordActivity).toHaveBeenCalledWith('vol-1', 'application_submitted');
    });

    it('throws ConflictException if application already exists', async () => {
      (prisma.opportunity.findUnique as jest.Mock).mockResolvedValue(mockOpportunity);
      (prisma.application.findUnique as jest.Mock).mockResolvedValue(mockApplication);

      await expect(
        service.apply('vol-1', 'opp-1', { method: ApplicationMethod.ONE_CLICK }),
      ).rejects.toThrow(ConflictException);

      expect(prisma.application.create).not.toHaveBeenCalled();
    });

    it('throws NotFoundException if opportunity not found', async () => {
      (prisma.opportunity.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        service.apply('vol-1', 'opp-missing', { method: ApplicationMethod.ONE_CLICK }),
      ).rejects.toThrow(NotFoundException);

      expect(prisma.application.findUnique).not.toHaveBeenCalled();
      expect(prisma.application.create).not.toHaveBeenCalled();
    });
  });

  describe('cancel()', () => {
    it('updates application status to REJECTED when user is the applicant', async () => {
      (prisma.application.findUnique as jest.Mock).mockResolvedValue({
        ...mockApplication,
        volunteerId: 'vol-1',
        status: ApplicationStatus.PENDING,
      });
      (prisma.application.update as jest.Mock).mockResolvedValue(mockApplication);

      const result = await service.cancel('app-1', 'vol-1');

      expect(result).toEqual({ applicationId: 'app-1' });
      expect(prisma.application.update).toHaveBeenCalledWith({
        where: { id: 'app-1' },
        data: { status: ApplicationStatus.REJECTED },
      });
    });

    it('throws ForbiddenException if user is not the applicant', async () => {
      (prisma.application.findUnique as jest.Mock).mockResolvedValue({
        ...mockApplication,
        volunteerId: 'vol-1',
      });

      await expect(service.cancel('app-1', 'other-user')).rejects.toThrow(ForbiddenException);

      expect(prisma.application.update).not.toHaveBeenCalled();
    });
  });

  describe('updateStatus()', () => {
    it('changes status to APPROVED when user is the organizer', async () => {
      (prisma.application.findUnique as jest.Mock).mockResolvedValue({
        ...mockApplication,
        status: ApplicationStatus.PENDING,
        opportunity: {
          id: 'opp-1',
          organizerId: 'org-1',
          organizationId: 'org-1',
        },
        conversation: { id: 'conv-1' },
      });
      (prisma.orgMember.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.conversation.findUnique as jest.Mock).mockResolvedValue({
        ...mockConversation,
        application: { status: ApplicationStatus.APPROVED },
        messages: [{ id: 'msg-1', senderId: 'org-1', text: 'Application approved', isSystem: true, createdAt: new Date() }],
      });

      const result = await service.updateStatus(
        'app-1',
        { status: ApplicationStatus.APPROVED },
        'org-1',
      );

      expect(result.application).toBeDefined();
      expect(result.application.status).toBe(ApplicationStatus.APPROVED);
      expect(prisma.$transaction).toHaveBeenCalled();
    });

    it('creates a conversation when approving a legacy application without one', async () => {
      (prisma.application.findUnique as jest.Mock).mockResolvedValue({
        ...mockApplication,
        status: ApplicationStatus.PENDING,
        opportunity: {
          id: 'opp-1',
          organizerId: 'org-1',
          organizationId: 'org-1',
        },
        conversation: null,
      });
      (prisma.orgMember.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.conversation.findUnique as jest.Mock).mockResolvedValue({
        ...mockConversation,
        id: 'conv-created',
        application: { status: ApplicationStatus.APPROVED },
        messages: [{ id: 'msg-1', senderId: 'org-1', text: 'Application approved', isSystem: true, createdAt: new Date() }],
      });

      const result = await service.updateStatus(
        'app-1',
        { status: ApplicationStatus.APPROVED },
        'org-1',
      );

      expect(result.conversation.id).toBe('conv-created');
      expect(prisma.conversation.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'conv-created' } }),
      );
    });

    it('throws ForbiddenException if user is not the organizer', async () => {
      (prisma.application.findUnique as jest.Mock).mockResolvedValue({
        ...mockApplication,
        opportunity: {
          id: 'opp-1',
          organizerId: 'org-1',
          organizationId: 'org-1',
        },
        conversation: null,
      });
      (prisma.orgMember.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        service.updateStatus('app-1', { status: ApplicationStatus.APPROVED }, 'other-user'),
      ).rejects.toThrow(ForbiddenException);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });
});
