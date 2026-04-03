import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApplicationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class GroupsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async createGroup(leaderId: string, dto: { name: string; description?: string; isPublic?: boolean }) {
    return this.prisma.$transaction(async (tx) => {
      const group = await tx.volunteerGroup.create({
        data: {
          name: dto.name,
          leaderId,
          description: dto.description,
          isPublic: dto.isPublic ?? false,
        },
      });

      await tx.groupMember.create({
        data: {
          groupId: group.id,
          userId: leaderId,
          role: 'LEADER',
        },
      });

      return group;
    });
  }

  async joinByInviteCode(userId: string, code: string) {
    const group = await this.prisma.volunteerGroup.findUnique({
      where: { inviteCode: code },
    });
    if (!group) {
      throw new NotFoundException('Group not found by invite code');
    }

    const existing = await this.prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId: group.id, userId } },
    });
    if (existing) {
      throw new ConflictException('You are already a member of this group');
    }

    await this.prisma.groupMember.create({
      data: {
        groupId: group.id,
        userId,
        role: 'MEMBER',
      },
    });

    return { groupId: group.id, groupName: group.name };
  }

  async applyAsGroup(groupId: string, opportunityId: string, leaderId: string) {
    const group = await this.prisma.volunteerGroup.findUnique({
      where: { id: groupId },
      include: { members: { include: { user: { select: { name: true } } } } },
    });
    if (!group) {
      throw new NotFoundException('Group not found');
    }
    if (group.leaderId !== leaderId) {
      throw new ForbiddenException('Only the group leader can submit group applications');
    }

    const opportunity = await this.prisma.opportunity.findUnique({
      where: { id: opportunityId },
      include: { organizer: true },
    });
    if (!opportunity) {
      throw new NotFoundException('Opportunity not found');
    }
    if (opportunity.isClosed || opportunity.isHidden) {
      throw new BadRequestException('Opportunity is not accepting applications');
    }

    const memberCount = group.members.length;
    const approvedCount = await this.prisma.application.count({
      where: { opportunityId, status: ApplicationStatus.APPROVED },
    });
    const pendingCount = await this.prisma.application.count({
      where: { opportunityId, status: ApplicationStatus.PENDING },
    });
    const availableSpots = opportunity.spotsTotal - approvedCount - pendingCount;

    if (opportunity.spotsTotal > 0 && memberCount > availableSpots) {
      throw new BadRequestException(
        `Not enough spots: need ${memberCount}, available ${Math.max(0, availableSpots)}`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const groupApplication = await tx.groupApplication.create({
        data: {
          groupId,
          opportunityId,
          submittedBy: leaderId,
          status: 'PENDING',
        },
      });

      for (const member of group.members) {
        const existing = await tx.application.findUnique({
          where: {
            opportunityId_volunteerId: {
              opportunityId,
              volunteerId: member.userId,
            },
          },
        });
        if (existing) continue;

        const application = await tx.application.create({
          data: {
            opportunityId,
            volunteerId: member.userId,
            status: ApplicationStatus.PENDING,
            appliedDate: new Date(),
          },
        });

        await tx.conversation.create({
          data: {
            applicationId: application.id,
            volunteerId: member.userId,
            organizerId: opportunity.organizerId,
            opportunityId,
          },
        });
      }

      this.notificationsService
        .create({
          userId: opportunity.organizerId,
          type: 'NEW_APPLICATION',
          title: `Group "${group.name}" (${memberCount} volunteers) applied`,
          body: `Group of ${memberCount} volunteers applied to "${opportunity.title}"`,
          link: `/org/opportunities/${opportunityId}/applicants`,
        })
        .catch(() => {});

      return groupApplication;
    });
  }

  async getMyGroups(userId: string) {
    const memberships = await this.prisma.groupMember.findMany({
      where: { userId },
      include: {
        group: {
          include: {
            leader: { select: { id: true, name: true } },
            members: { include: { user: { select: { id: true, name: true, avatar: true } } } },
          },
        },
      },
    });

    return memberships.map((m) => ({
      id: m.group.id,
      name: m.group.name,
      description: m.group.description,
      isPublic: m.group.isPublic,
      inviteCode: m.group.inviteCode,
      myRole: m.role,
      leader: m.group.leader,
      memberCount: m.group.members.length,
      members: m.group.members.map((gm) => ({
        id: gm.userId,
        name: gm.user.name,
        avatar: gm.user.avatar,
        role: gm.role,
      })),
      createdAt: m.group.createdAt.toISOString(),
    }));
  }

  async getGroupById(id: string) {
    const group = await this.prisma.volunteerGroup.findUnique({
      where: { id },
      include: {
        leader: { select: { id: true, name: true, avatar: true } },
        members: { include: { user: { select: { id: true, name: true, avatar: true } } } },
      },
    });
    if (!group) {
      throw new NotFoundException('Group not found');
    }

    return {
      id: group.id,
      name: group.name,
      description: group.description,
      isPublic: group.isPublic,
      inviteCode: group.inviteCode,
      leader: group.leader,
      memberCount: group.members.length,
      members: group.members.map((gm) => ({
        id: gm.userId,
        name: gm.user.name,
        avatar: gm.user.avatar,
        role: gm.role,
      })),
      createdAt: group.createdAt.toISOString(),
    };
  }

  async leaveGroup(groupId: string, userId: string) {
    const group = await this.prisma.volunteerGroup.findUnique({
      where: { id: groupId },
    });
    if (!group) {
      throw new NotFoundException('Group not found');
    }
    if (group.leaderId === userId) {
      throw new BadRequestException('Group leader cannot leave. Transfer leadership or delete the group.');
    }

    const membership = await this.prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
    });
    if (!membership) {
      throw new NotFoundException('You are not a member of this group');
    }

    await this.prisma.groupMember.delete({
      where: { id: membership.id },
    });

    return { ok: true };
  }

  async generateInviteLink(groupId: string, userId: string) {
    const group = await this.prisma.volunteerGroup.findUnique({
      where: { id: groupId },
    });
    if (!group) {
      throw new NotFoundException('Group not found');
    }

    const membership = await this.prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
    });
    if (!membership) {
      throw new ForbiddenException('Only group members can generate invite links');
    }

    return { inviteCode: group.inviteCode };
  }
}
