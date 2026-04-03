import {
  ForbiddenException,
  NotFoundException,
  Injectable,
} from '@nestjs/common';
import { OrgVerificationStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AUDIT_EVENT } from '../audit/audit.constants';
import { EventBusService } from '../../common/event-bus/event-bus.service';
import type { SubmitOrgVerificationDto } from './dto/submit-org-verification.dto';
import type { SetOrgVerificationStatusDto } from './dto/set-org-verification-status.dto';
import type { ListOrgVerificationQueryDto } from './dto/list-org-verification-query.dto';

export interface OrgVerificationRequestResponse {
  id: string;
  orgUserId: string;
  organizationId: string | null;
  orgName: string;
  website: string | null;
  inn: string | null;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  status: string;
  submittedAt: string | null;
  updatedAt: string;
  reviewerNote: string | null;
  attachments: Array<{ id: string; name: string; url: string; mimeType: string | null; kind: string }>;
}

async function toRequestResponse(
  prisma: PrismaService,
  row: {
    id: string;
    orgUserId: string;
    organizationId: string | null;
    orgName: string;
    website: string | null;
    inn: string | null;
    contactName: string;
    contactEmail: string;
    contactPhone: string | null;
    status: OrgVerificationStatus;
    submittedAt: Date | null;
    updatedAt: Date;
    reviewerNote: string | null;
  },
): Promise<OrgVerificationRequestResponse> {
  const attachments = await prisma.attachment.findMany({
    where: { entityType: 'org_verification', entityId: row.id },
    select: { id: true, name: true, url: true, mimeType: true, kind: true },
  });
  return {
    id: row.id,
    orgUserId: row.orgUserId,
    organizationId: row.organizationId,
    orgName: row.orgName,
    website: row.website,
    inn: row.inn,
    contactName: row.contactName,
    contactEmail: row.contactEmail,
    contactPhone: row.contactPhone,
    status: row.status,
    submittedAt: row.submittedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
    reviewerNote: row.reviewerNote,
    attachments: attachments.map((a) => ({
      id: a.id,
      name: a.name,
      url: a.url,
      mimeType: a.mimeType,
      kind: a.kind,
    })),
  };
}

@Injectable()
export class OrgVerificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: EventBusService,
  ) {}

  async submit(orgUserId: string, dto: SubmitOrgVerificationDto) {
    const now = new Date();
    const request = await this.prisma.orgVerificationRequest.create({
      data: {
        orgUserId,
        organizationId: dto.organizationId ?? null,
        orgName: dto.orgName,
        website: dto.website ?? null,
        inn: dto.inn ?? null,
        contactName: dto.contactName,
        contactEmail: dto.contactEmail,
        contactPhone: dto.contactPhone ?? null,
        status: OrgVerificationStatus.IN_REVIEW,
        submittedAt: now,
        updatedAt: now,
      },
    });
    return { request: await toRequestResponse(this.prisma, request) };
  }

  async setStatus(
    id: string,
    dto: SetOrgVerificationStatusDto,
    userId: string,
  ) {
    const request = await this.prisma.orgVerificationRequest.findUnique({
      where: { id },
    });
    if (!request) {
      throw new NotFoundException({
        message: 'Verification request not found',
        code: 'NOT_FOUND',
      });
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    if (!user || user.role !== UserRole.ADMIN) {
      throw new ForbiddenException({
        message: 'Only admin can change verification status',
        code: 'FORBIDDEN',
      });
    }

    const now = new Date();
    const updated = await this.prisma.orgVerificationRequest.update({
      where: { id },
      data: {
        status: dto.status,
        ...(dto.reviewerNote !== undefined && { reviewerNote: dto.reviewerNote }),
        updatedAt: now,
      },
    });

    if (dto.status === OrgVerificationStatus.APPROVED && updated.organizationId) {
      await this.prisma.organization.update({
        where: { id: updated.organizationId },
        data: { isVerified: true, verifiedAt: now },
      });
    }
    await this.eventBus.publish(AUDIT_EVENT, {
      actorId: userId,
      actorRole: user.role,
      action: 'ORG_VERIFICATION_SET_STATUS',
      targetType: 'ORG_VERIFICATION_REQUEST',
      targetId: id,
      details: {
        fromStatus: request.status,
        toStatus: dto.status,
        reviewerNote: dto.reviewerNote,
      },
    });
    return { request: await toRequestResponse(this.prisma, updated) };
  }

  async list(query: ListOrgVerificationQueryDto) {
    const limit = Math.min(query.limit ?? 20, 100);
    const where: { status?: OrgVerificationStatus } = {};
    if (query.status) where.status = query.status;

    const cursor =
      query.cursor && query.cursor.trim() ? { id: query.cursor } : undefined;

    const rows = await this.prisma.orgVerificationRequest.findMany({
      where,
      orderBy: { submittedAt: 'desc' },
      take: limit + 1,
      ...(cursor && { cursor }),
    });

    const hasMore = rows.length > limit;
    const slice = rows.slice(0, limit);
    const items = await Promise.all(
      slice.map((row) => toRequestResponse(this.prisma, row)),
    );
    const nextCursor =
      hasMore && items.length > 0 ? items[items.length - 1].id : null;

    return { items, nextCursor };
  }
}
