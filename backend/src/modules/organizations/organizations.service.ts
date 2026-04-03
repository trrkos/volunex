import {
  ForbiddenException,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { OrgInviteStatus, OrgMemberRole } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateOrganizationDto } from './dto/create-organization.dto';
import type { CreateInviteDto } from './dto/create-invite.dto';

const INVITE_TOKEN_BYTES = 32;
const ROLES_CAN_INVITE: OrgMemberRole[] = [OrgMemberRole.OWNER, OrgMemberRole.MANAGER];

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  async assertMemberWithRole(organizationId: string, userId: string, allowedRoles: OrgMemberRole[]) {
    const member = await this.prisma.orgMember.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
    });
    if (!member || !allowedRoles.includes(member.role)) {
      throw new ForbiddenException({ message: 'Forbidden', code: 'FORBIDDEN' });
    }
    return member;
  }

  async create(userId: string, dto: CreateOrganizationDto) {
    const org = await this.prisma.organization.create({
      data: {
        name: dto.name,
        type: dto.type,
        address: dto.address,
        contactEmail: dto.contactEmail,
        contactPhone: dto.contactPhone,
      },
    });
    await this.prisma.orgMember.create({
      data: {
        organizationId: org.id,
        userId,
        role: OrgMemberRole.OWNER,
        addedAt: new Date(),
      },
    });
    return org;
  }

  async findById(id: string) {
    const org = await this.prisma.organization.findUnique({ where: { id } });
    if (!org) throw new NotFoundException({ message: 'Organization not found', code: 'NOT_FOUND' });
    return org;
  }

  async getTopOrganizations(limit = 10) {
    const orgs = await this.prisma.organization.findMany({
      where: {
        isVerified: true,
        reviewCount: { gte: 3 },
        avgRating: { not: null },
      },
      orderBy: [{ avgRating: 'desc' }, { reviewCount: 'desc' }],
      take: Math.min(limit, 50),
      select: {
        id: true,
        name: true,
        type: true,
        isVerified: true,
        avgRating: true,
        reviewCount: true,
      },
    });
    return orgs;
  }

  async findMyMembers(userId: string) {
    const member = await this.prisma.orgMember.findFirst({
      where: { userId },
      include: { organization: true },
    });
    if (!member) return [];
    return this.findMembers(member.organizationId, userId);
  }

  async findMembers(organizationId: string, userId: string) {
    await this.assertMemberWithRole(organizationId, userId, [
      OrgMemberRole.OWNER,
      OrgMemberRole.MANAGER,
      OrgMemberRole.RECRUITER,
      OrgMemberRole.CONTENT,
      OrgMemberRole.VIEWER,
    ]);
    return this.prisma.orgMember.findMany({
      where: { organizationId },
      include: { user: { select: { id: true, email: true, name: true, avatar: true } } },
      orderBy: { addedAt: 'asc' },
    });
  }

  async findInvites(organizationId: string, userId: string, pendingOnly = true) {
    await this.assertMemberWithRole(organizationId, userId, ROLES_CAN_INVITE);
    return this.prisma.orgInvite.findMany({
      where: {
        organizationId,
        ...(pendingOnly ? { status: OrgInviteStatus.PENDING } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createInvite(organizationId: string, dto: CreateInviteDto, createdByUserId: string) {
    await this.assertMemberWithRole(organizationId, createdByUserId, ROLES_CAN_INVITE);
    const existing = await this.prisma.orgMember.findFirst({
      where: {
        organizationId,
        user: { email: dto.email },
      },
    });
    if (existing) {
      throw new ConflictException({
        message: 'User is already a member',
        code: 'CONFLICT',
      });
    }
    const token = randomBytes(INVITE_TOKEN_BYTES).toString('hex');
    const invite = await this.prisma.orgInvite.create({
      data: {
        organizationId,
        email: dto.email,
        role: dto.role,
        token,
        status: OrgInviteStatus.PENDING,
        createdAt: new Date(),
        createdByUserId,
      },
    });
    return { ...invite, inviteLink: `/join/${invite.token}` };
  }

  async revokeInvite(inviteId: string, userId: string) {
    const invite = await this.prisma.orgInvite.findUnique({ where: { id: inviteId } });
    if (!invite) throw new NotFoundException({ message: 'Invite not found', code: 'NOT_FOUND' });
    if (invite.status !== OrgInviteStatus.PENDING) {
      throw new BadRequestException({ message: 'Invite is not pending', code: 'VALIDATION' });
    }
    await this.assertMemberWithRole(invite.organizationId, userId, ROLES_CAN_INVITE);
    const updated = await this.prisma.orgInvite.update({
      where: { id: inviteId },
      data: { status: OrgInviteStatus.REVOKED, revokedAt: new Date() },
    });
    return updated;
  }

  async acceptInvite(token: string, userId: string) {
    const invite = await this.prisma.orgInvite.findUnique({
      where: { token },
      include: { organization: true },
    });
    if (!invite) {
      throw new NotFoundException({ message: 'Invite not found', code: 'NOT_FOUND' });
    }
    if (invite.status !== OrgInviteStatus.PENDING) {
      throw new BadRequestException({ message: 'Invite is no longer valid', code: 'VALIDATION' });
    }
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true,
        avatar: true,
        skills: true,
        locale: true,
        impactHours: true,
        bio: true,
        city: true,
        phone: true,
        telegram: true,
        settings: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!user || user.email !== invite.email) {
      throw new ForbiddenException({
        message: 'Invite email does not match your account',
        code: 'FORBIDDEN',
      });
    }
    const existing = await this.prisma.orgMember.findUnique({
      where: {
        organizationId_userId: { organizationId: invite.organizationId, userId },
      },
    });
    if (existing) {
      throw new ConflictException({ message: 'Already a member', code: 'CONFLICT' });
    }
    const [updatedInvite, member] = await this.prisma.$transaction([
      this.prisma.orgInvite.update({
        where: { id: invite.id },
        data: {
          status: OrgInviteStatus.ACCEPTED,
          acceptedAt: new Date(),
          acceptedByUserId: userId,
        },
      }),
      this.prisma.orgMember.create({
        data: {
          organizationId: invite.organizationId,
          userId,
          role: invite.role,
          addedAt: new Date(),
        },
        include: { user: { select: { id: true, email: true, name: true, avatar: true } } },
      }),
    ]);
    return { invite: updatedInvite, member, user };
  }
}
