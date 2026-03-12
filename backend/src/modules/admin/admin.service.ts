import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  Injectable,
} from '@nestjs/common';
import { UserRole, UserStatus, type Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { SetUserRoleDto } from './dto/set-user-role.dto';
import type { SetUserStatusDto } from './dto/set-user-status.dto';
import type { ListUsersQueryDto } from './dto/list-users-query.dto';
import type { SetVisibilityDto } from './dto/set-visibility.dto';
import type { UpdatePlatformSettingsDto } from './dto/update-platform-settings.dto';
import type { MlSettings, MlSettingsDto } from './dto/ml-settings.dto';

const DEFAULT_ML_SETTINGS: MlSettings = {
  bertWeight: 0.4,
  cfWeight: 0.4,
  rulesWeight: 0.2,
};

const USER_SELECT = {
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
} as const;

type UserWithoutPassword = Prisma.UserGetPayload<{ select: typeof USER_SELECT }>;

function toUserResponse(row: UserWithoutPassword) {
  return {
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async setUserRole(userId: string, dto: SetUserRoleDto, adminId: string) {
    const admin = await this.prisma.user.findUnique({
      where: { id: adminId },
      select: { role: true },
    });
    if (!admin || admin.role !== UserRole.ADMIN) {
      throw new ForbiddenException({ message: 'Admin only', code: 'FORBIDDEN' });
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: USER_SELECT,
    });
    if (!user) {
      throw new NotFoundException({ message: 'User not found', code: 'NOT_FOUND' });
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { role: dto.role },
      select: USER_SELECT,
    });

    const auditEvent = await this.audit.create({
      actorId: adminId,
      actorRole: UserRole.ADMIN,
      action: 'SET_USER_ROLE',
      targetType: 'USER',
      targetId: userId,
      details: { fromRole: user.role, toRole: dto.role },
    });
    return { user: toUserResponse(updated), auditEvent };
  }

  async setUserStatus(userId: string, dto: SetUserStatusDto, adminId: string) {
    const admin = await this.prisma.user.findUnique({
      where: { id: adminId },
      select: { role: true },
    });
    if (!admin || admin.role !== UserRole.ADMIN) {
      throw new ForbiddenException({ message: 'Admin only', code: 'FORBIDDEN' });
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: USER_SELECT,
    });
    if (!user) {
      throw new NotFoundException({ message: 'User not found', code: 'NOT_FOUND' });
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { status: dto.status },
      select: USER_SELECT,
    });

    if (dto.status === UserStatus.SUSPENDED || dto.status === UserStatus.DELETED) {
      await this.prisma.$transaction([
        this.prisma.user.update({ where: { id: userId }, data: { refreshTokenHash: null } }),
        this.prisma.refreshToken.deleteMany({ where: { userId } }),
      ]);
    }

    const auditEvent = await this.audit.create({
      actorId: adminId,
      actorRole: UserRole.ADMIN,
      action: 'SET_USER_STATUS',
      targetType: 'USER',
      targetId: userId,
      details: { fromStatus: user.status, toStatus: dto.status },
    });
    return { user: toUserResponse(updated), auditEvent };
  }

  async listUsers(query: ListUsersQueryDto) {
    const limit = Math.min(query.limit ?? 20, 100);
    const where: Prisma.UserWhereInput = {};
    if (query.role) where.role = query.role;
    if (query.status) where.status = query.status;
    if (query.q?.trim()) {
      where.OR = [
        { email: { contains: query.q.trim(), mode: 'insensitive' } },
        { name: { contains: query.q.trim(), mode: 'insensitive' } },
      ];
    }

    const cursor =
      query.cursor && query.cursor.trim() ? { id: query.cursor } : undefined;

    const rows = await this.prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      ...(cursor && { cursor }),
      select: USER_SELECT,
    });

    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit).map(toUserResponse);
    const nextCursor =
      hasMore && items.length > 0 ? items[items.length - 1].id : null;

    return { items, nextCursor };
  }

  async getPlatformSettings() {
    const row = await this.prisma.platformSettings.findFirst();
    if (!row) {
      return {
        id: '',
        categories: [],
        maxFilesPerUpload: 5,
        maxUploadSizeBytes: 10 * 1024 * 1024,
        allowedMimeTypes: ['image/*', 'application/pdf'],
        moderationSettings: null,
        updatedAt: new Date().toISOString(),
      };
    }
    return {
      id: row.id,
      categories: row.categories,
      maxFilesPerUpload: row.maxFilesPerUpload,
      maxUploadSizeBytes: row.maxUploadSizeBytes,
      allowedMimeTypes: row.allowedMimeTypes,
      moderationSettings: row.moderationSettings as Record<string, unknown> | null,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async getMlSettings(): Promise<MlSettings> {
    const row = await this.prisma.platformSettings.findFirst();
    if (!row?.value || typeof row.value !== 'object') {
      return { ...DEFAULT_ML_SETTINGS };
    }
    const value = row.value as Record<string, unknown>;
    const ml = value.mlSettings;
    if (!ml || typeof ml !== 'object') {
      return { ...DEFAULT_ML_SETTINGS };
    }
    const m = ml as Record<string, unknown>;
    const bert = typeof m.bertWeight === 'number' ? m.bertWeight : DEFAULT_ML_SETTINGS.bertWeight;
    const cf = typeof m.cfWeight === 'number' ? m.cfWeight : DEFAULT_ML_SETTINGS.cfWeight;
    const rules = typeof m.rulesWeight === 'number' ? m.rulesWeight : DEFAULT_ML_SETTINGS.rulesWeight;
    return { bertWeight: bert, cfWeight: cf, rulesWeight: rules };
  }

  async updateMlSettings(dto: MlSettingsDto, adminId: string): Promise<MlSettings> {
    const admin = await this.prisma.user.findUnique({
      where: { id: adminId },
      select: { role: true },
    });
    if (!admin || admin.role !== UserRole.ADMIN) {
      throw new ForbiddenException({ message: 'Admin only', code: 'FORBIDDEN' });
    }
    const sum = dto.bertWeight + dto.cfWeight + dto.rulesWeight;
    if (Math.abs(sum - 1.0) > 1e-6) {
      throw new BadRequestException({
        message: 'Weights must sum to 1.0',
        code: 'VALIDATION',
      });
    }
    const settings: MlSettings = {
      bertWeight: dto.bertWeight,
      cfWeight: dto.cfWeight,
      rulesWeight: dto.rulesWeight,
    };
    let row = await this.prisma.platformSettings.findFirst();
    const valueUpdate = (row?.value && typeof row.value === 'object'
      ? { ...(row.value as Record<string, unknown>) }
      : {}) as Record<string, unknown>;
    const ml: Record<string, unknown> = {
      bertWeight: settings.bertWeight,
      cfWeight: settings.cfWeight,
      rulesWeight: settings.rulesWeight,
    };
    valueUpdate.mlSettings = ml;

    if (!row) {
      row = await this.prisma.platformSettings.create({
        data: {
          categories: [],
          maxFilesPerUpload: 5,
          maxUploadSizeBytes: 10 * 1024 * 1024,
          allowedMimeTypes: ['image/*', 'application/pdf'],
          value: valueUpdate as Prisma.InputJsonValue,
        },
      });
    } else {
      row = await this.prisma.platformSettings.update({
        where: { id: row.id },
        data: { value: valueUpdate as Prisma.InputJsonValue },
      });
    }
    await this.audit.create({
      actorId: adminId,
      actorRole: UserRole.ADMIN,
      action: 'UPDATE_ML_SETTINGS',
      targetType: 'PLATFORM_SETTINGS',
      targetId: row.id,
      details: ml,
    });
    return settings;
  }

  async updatePlatformSettings(
    dto: UpdatePlatformSettingsDto,
    adminId: string,
  ) {
    const admin = await this.prisma.user.findUnique({
      where: { id: adminId },
      select: { role: true },
    });
    if (!admin || admin.role !== UserRole.ADMIN) {
      throw new ForbiddenException({ message: 'Admin only', code: 'FORBIDDEN' });
    }

    const data: Prisma.PlatformSettingsUpdateInput = {};
    if (dto.categories !== undefined) data.categories = dto.categories;
    if (dto.maxFilesPerUpload !== undefined)
      data.maxFilesPerUpload = dto.maxFilesPerUpload;
    if (dto.maxUploadSizeBytes !== undefined)
      data.maxUploadSizeBytes = dto.maxUploadSizeBytes;
    if (dto.allowedMimeTypes !== undefined)
      data.allowedMimeTypes = dto.allowedMimeTypes;
    if (dto.moderationSettings !== undefined)
      data.moderationSettings = dto.moderationSettings as Prisma.InputJsonValue;

    let row = await this.prisma.platformSettings.findFirst();
    if (!row) {
      row = await this.prisma.platformSettings.create({
        data: {
          categories: dto.categories ?? [],
          maxFilesPerUpload: dto.maxFilesPerUpload ?? 5,
          maxUploadSizeBytes: dto.maxUploadSizeBytes ?? 10 * 1024 * 1024,
          allowedMimeTypes: dto.allowedMimeTypes ?? ['image/*', 'application/pdf'],
          moderationSettings: (dto.moderationSettings as Prisma.InputJsonValue) ?? undefined,
        },
      });
    } else {
      row = await this.prisma.platformSettings.update({
        where: { id: row.id },
        data,
      });
    }

    const settings = {
      id: row.id,
      categories: row.categories,
      maxFilesPerUpload: row.maxFilesPerUpload,
      maxUploadSizeBytes: row.maxUploadSizeBytes,
      allowedMimeTypes: row.allowedMimeTypes,
      moderationSettings: row.moderationSettings as Record<string, unknown> | null,
      updatedAt: row.updatedAt.toISOString(),
    };
    const auditEvent = await this.audit.create({
      actorId: adminId,
      actorRole: UserRole.ADMIN,
      action: 'UPDATE_PLATFORM_SETTINGS',
      targetType: 'PLATFORM_SETTINGS',
      targetId: row.id,
      details: {},
    });
    return { settings, auditEvent };
  }

  async setVisibility(
    opportunityId: string,
    dto: SetVisibilityDto,
    adminId: string,
  ) {
    const admin = await this.prisma.user.findUnique({
      where: { id: adminId },
      select: { role: true },
    });
    if (!admin || admin.role !== UserRole.ADMIN) {
      throw new ForbiddenException({ message: 'Admin only', code: 'FORBIDDEN' });
    }

    const opp = await this.prisma.opportunity.findUnique({
      where: { id: opportunityId },
      include: { organization: true },
    });
    if (!opp) {
      throw new NotFoundException({
        message: 'Opportunity not found',
        code: 'NOT_FOUND',
      });
    }

    const now = new Date();
    const updated = await this.prisma.opportunity.update({
      where: { id: opportunityId },
      data: {
        isHidden: dto.hidden,
        hiddenReason: dto.hidden ? (dto.reason ?? null) : null,
        hiddenAt: dto.hidden ? now : null,
      },
      include: { organization: true },
    });

    const auditEvent = await this.audit.create({
      actorId: adminId,
      actorRole: UserRole.ADMIN,
      action: 'SET_OPPORTUNITY_VISIBILITY',
      targetType: 'OPPORTUNITY',
      targetId: opportunityId,
      details: { hidden: dto.hidden, reason: dto.reason },
    });

    const typeToApi = (t: string) => (t === 'LongTerm' ? 'Long-term' : t);
    const opportunity = {
      id: updated.id,
      title: updated.title,
      organizerId: updated.organizerId,
      organization: updated.organizationName ?? updated.organization?.name ?? '',
      location: updated.location ?? '',
      date: updated.date,
      type: typeToApi(updated.type),
      description: updated.description,
      imageUrl: updated.imageUrl ?? '',
      category: updated.category,
      spotsTotal: updated.spotsTotal,
      spotsFilled: updated.spotsFilled,
      tags: updated.tags ?? [],
      isHidden: updated.isHidden ?? undefined,
      hiddenReason: updated.hiddenReason ?? undefined,
      hiddenAt: updated.hiddenAt?.toISOString(),
    };
    return { opportunity, auditEvent };
  }

  async listCompanies(): Promise<{ id: string; name: string; slug: string }[]> {
    const rows = await this.prisma.company.findMany({
      orderBy: { name: 'asc' },
      select: { id: true, name: true, slug: true },
    });
    return rows;
  }
}
