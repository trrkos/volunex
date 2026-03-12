/* eslint-disable @typescript-eslint/no-explicit-any -- RPC payloads are method-specific; see backend/LINT-WARNINGS.md */
import { ApiExcludeController } from '@nestjs/swagger';
import { Body, Controller, ForbiddenException, Post, UnauthorizedException, UseGuards } from '@nestjs/common';
import { CurrentUser, type JwtPayloadUser } from '../common/decorators/current-user.decorator';
import { OptionalJwtGuard } from '../common/guards/optional-jwt.guard';
import { ApplicationsService } from './applications/applications.service';
import { ConversationsService } from './conversations/conversations.service';
import { HoursService } from './hours/hours.service';
import { CertificatesService } from './hours/certificates.service';
import { MessagesService } from './messages/messages.service';
import { OpportunitiesService } from './opportunities/opportunities.service';
import { OrganizationsService } from './organizations/organizations.service';
import { UsersService } from './users/users.service';
import { ModerationService } from './moderation/moderation.service';
import { OrgVerificationService } from './org-verification/org-verification.service';
import { RecommendationsService } from './recommendations/recommendations.service';
import { AdminService } from './admin/admin.service';
import { AnalyticsService } from './analytics/analytics.service';
import { AuditService } from './audit/audit.service';
import { UserRole } from '@prisma/client';

/**
 * RPC-style endpoints to match frontend `api/client.ts` HTTP mode:
 * POST /api/<methodName>
 * Uses OptionalJwtGuard so currentUser is set when Authorization: Bearer <token> is sent.
 */
@ApiExcludeController()
@Controller('/api')
@UseGuards(OptionalJwtGuard)
export class RpcApiController {
  constructor(
    private readonly opportunities: OpportunitiesService,
    private readonly applications: ApplicationsService,
    private readonly conversations: ConversationsService,
    private readonly messages: MessagesService,
    private readonly hours: HoursService,
    private readonly certificates: CertificatesService,
    private readonly orgVerification: OrgVerificationService,
    private readonly recommendations: RecommendationsService,
    private readonly moderation: ModerationService,
    private readonly audit: AuditService,
    private readonly analytics: AnalyticsService,
    private readonly admin: AdminService,
    private readonly organizations: OrganizationsService,
    private readonly users: UsersService,
  ) {}

  private userIdFromHeader(xDemoUserId?: string): string | null {
    const v = (xDemoUserId ?? '').trim();
    return v ? v : null;
  }

  /**
   * @deprecated Use REST endpoint: GET /opportunities
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/listOpportunities')
  async listOpportunities(
    @Body() req: { q?: string; category?: string; type?: string; organizerId?: string; page?: { limit?: number; cursor?: string | null } },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    const role = (user?.role as UserRole) ?? null;
    const result = await this.opportunities.list(
      {
        q: req.q,
        category: req.category,
        type: req.type,
        organizerId: req.organizerId,
        limit: req.page?.limit ?? 20,
        cursor: req.page?.cursor ?? undefined,
      },
      role,
    );
    return { items: result.items, nextCursor: result.nextCursor, total: result.total };
  }

  /**
   * @deprecated Use REST endpoint: GET /recommendations?limit=
   */
  @Post('/listRecommendations')
  async listRecommendations(
    @Body() req: { limit?: number },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user?.id) throw new UnauthorizedException({ message: 'Unauthorized', code: 'UNAUTHORIZED' });
    const limit = Math.min(Math.max(1, req.limit ?? 12), 24);
    const items = await this.recommendations.list(user.id, limit);
    return { items };
  }

  /**
   * @deprecated Use REST endpoint: POST /opportunities
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/createOpportunity')
  async createOpportunity(
    @Body()
    req: {
      title: string;
      organizationId: string;
      organizationName?: string;
      location?: string;
      date?: string;
      type?: string;
      description?: string;
      imageUrl?: string;
      category?: string;
      spotsTotal?: number;
      tags?: string[];
      isDraft?: boolean;
    },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    const opportunity = await this.opportunities.create(user.id, {
      title: req.title,
      organizationId: req.organizationId,
      organizationName: req.organizationName,
      location: req.location,
      date: req.date,
      type: req.type as any,
      description: req.description,
      imageUrl: req.imageUrl,
      category: req.category,
      spotsTotal: req.spotsTotal,
      tags: req.tags,
      isDraft: req.isDraft,
    });
    return { opportunity };
  }

  /**
   * @deprecated Use REST endpoint: PATCH /opportunities/:id
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/updateOpportunity')
  async updateOpportunity(
    @Body() req: { id: string; patch: Record<string, unknown> },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    const opportunity = await this.opportunities.update(req.id, req.patch as any, user.id);
    return { opportunity };
  }

  /**
   * @deprecated Use REST endpoint: PATCH /users/me
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/updateMe')
  async updateMe(
    @Body() req: Partial<{ name: string; email: string; bio: string; city: string; phone: string; telegram: string; skills: string[]; locale: string; settings: unknown }>,
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    const u = await this.users.updateMe(user.id, req as any);
    return { user: u };
  }

  /**
   * @deprecated Use REST endpoint: POST /organizations/:id/invites
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/createOrgInvite')
  async createOrgInvite(
    @Body() req: { organizationId: string; email: string; role: string },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    const result = await this.organizations.createInvite(req.organizationId, { email: req.email, role: req.role as any }, user.id);
    const auditEvent = await this.audit.create({
      actorId: user.id,
      actorRole: user.role as any,
      action: 'CREATE_ORG_INVITE',
      targetType: 'ORG_INVITE',
      targetId: result.id,
      details: { organizationId: req.organizationId, email: req.email },
    });
    const invite = {
      id: result.id,
      organizationId: result.organizationId,
      email: result.email,
      role: result.role,
      token: result.token,
      status: result.status,
      createdAt: (result as any).createdAt?.toISOString?.() ?? (result as any).createdAt,
      createdByUserId: result.createdByUserId,
    };
    return { invite, auditEvent };
  }

  /**
   * @deprecated Use REST endpoint: POST /organizations/invites/:inviteId/revoke
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/revokeOrgInvite')
  async revokeOrgInvite(
    @Body() req: { inviteId: string },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    const invite = await this.organizations.revokeInvite(req.inviteId, user.id);
    const auditEvent = await this.audit.create({
      actorId: user.id,
      actorRole: user.role as any,
      action: 'REVOKE_ORG_INVITE',
      targetType: 'ORG_INVITE',
      targetId: invite.id,
      details: { organizationId: invite.organizationId },
    });
    return {
      invite: {
        ...invite,
        createdAt: (invite as any).createdAt?.toISOString?.() ?? (invite as any).createdAt,
        revokedAt: (invite as any).revokedAt?.toISOString?.() ?? (invite as any).revokedAt,
      },
      auditEvent,
    };
  }

  /**
   * @deprecated Use REST endpoint: POST /organizations/invites/accept
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/acceptOrgInvite')
  async acceptOrgInvite(
    @Body() req: { token: string },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    const { invite, member, user: acceptedUser } = await this.organizations.acceptInvite(req.token.trim(), user.id);
    const auditEvent = await this.audit.create({
      actorId: user.id,
      actorRole: user.role as any,
      action: 'ACCEPT_ORG_INVITE',
      targetType: 'ORG_INVITE',
      targetId: invite.id,
      details: { organizationId: invite.organizationId },
    });
    const mapUser = (u: any) => (u ? { ...u, createdAt: u.createdAt?.toISOString?.(), updatedAt: u.updatedAt?.toISOString?.() } : u);
    return {
      invite: { ...invite, createdAt: (invite as any).createdAt?.toISOString?.(), acceptedAt: (invite as any).acceptedAt?.toISOString?.() },
      member: { ...member, addedAt: (member as any).addedAt?.toISOString?.() },
      user: mapUser(acceptedUser),
      auditEvent,
    };
  }

  /**
   * @deprecated Use REST endpoint: POST /opportunities/:opportunityId/apply
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/applyToOpportunity')
  async applyToOpportunity(
    @Body() req: { opportunityId: string; method: string; form?: Record<string, unknown> },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    return this.applications.apply(user.id, req.opportunityId, {
      method: req.method as 'ONE_CLICK' | 'FORM',
      form: req.form,
    });
  }

  /**
   * @deprecated Use REST endpoint: POST /applications/:id/cancel
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/cancelApplication')
  async cancelApplication(
    @Body() req: { applicationId: string },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    return this.applications.cancel(req.applicationId, user.id);
  }

  /**
   * @deprecated Use REST endpoint: PATCH /applications/:id/status
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/updateApplicationStatus')
  async updateApplicationStatus(
    @Body() req: { applicationId: string; status: string },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    return this.applications.updateStatus(req.applicationId, { status: req.status as any }, user.id);
  }

  /**
   * @deprecated Use REST endpoint: GET /applications
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/listApplications')
  async listApplications(
    @Body() req: {
      volunteerId?: string;
      organizerId?: string;
      opportunityId?: string;
      status?: string;
      page?: { limit?: number; cursor?: string | null };
    },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    // IDOR fix: volunteer sees only own applications, organizer only own initiatives; admin/moderator may filter by req
    const volunteerId =
      user.role === UserRole.VOLUNTEER ? user.id : req.volunteerId;
    const organizerId =
      user.role === UserRole.ORGANIZER ? user.id : req.organizerId;
    const result = await this.applications.list({
      volunteerId,
      organizerId,
      opportunityId: req.opportunityId,
      status: req.status as any,
      limit: req.page?.limit ?? 20,
      cursor: req.page?.cursor ?? undefined,
    });
    return { items: result.items, nextCursor: result.nextCursor };
  }

  /**
   * @deprecated Use REST endpoint: GET /conversations
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/listConversations')
  async listConversations(
    @Body() req: {
      volunteerId?: string;
      organizerId?: string;
      opportunityId?: string;
      page?: { limit?: number; cursor?: string | null };
    },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    const result = await this.conversations.listForUser(user.id, {
      volunteerId: req.volunteerId,
      organizerId: req.organizerId,
      opportunityId: req.opportunityId,
      limit: req.page?.limit ?? 20,
      cursor: req.page?.cursor ?? undefined,
    });
    return { items: result.items, nextCursor: result.nextCursor };
  }

  /**
   * @deprecated Use REST endpoint: POST /conversations/:id/messages
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/sendMessage')
  async sendMessage(
    @Body() req: { conversationId: string; senderId: string; text: string; attachments?: unknown[] },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    return this.messages.send(req.conversationId, user.id, {
      text: req.text,
      attachments: req.attachments,
    });
  }

  /**
   * @deprecated Use REST endpoint: PATCH /organizations/:orgId/conversations/:conversationId/meta
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/updateOrgConversationMeta')
  async updateOrgConversationMeta(
    @Body() req: { organizationId: string; conversationId: string; patch: { state?: string; internalNote?: string } },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    return this.conversations.updateOrgMeta(
      req.organizationId,
      req.conversationId,
      req.patch as any,
      user.id,
    );
  }

  /**
   * @deprecated Use REST endpoint: POST /hours
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/addHourEntry')
  async addHourEntry(
    @Body() req: { opportunityId: string; date: string; hours: number; note?: string },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    return this.hours.addEntry(user.id, {
      opportunityId: req.opportunityId,
      date: req.date,
      hours: req.hours,
      note: req.note,
    });
  }

  /**
   * @deprecated Use REST endpoint: PATCH /hours/:id/status
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/setHourEntryStatus')
  async setHourEntryStatus(
    @Body() req: { id: string; status: string; reviewerNote?: string },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    return this.hours.setStatus(req.id, { status: req.status as any, reviewerNote: req.reviewerNote }, user.id);
  }

  /**
   * @deprecated Use REST endpoint: POST /org-verification
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/submitOrgVerification')
  async submitOrgVerification(
    @Body()
    req: {
      orgName: string;
      website?: string;
      inn?: string;
      contactName: string;
      contactEmail: string;
      contactPhone?: string;
      organizationId?: string;
    },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    if (user.role !== UserRole.ORGANIZER && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException({ message: 'Only organizer or admin can submit', code: 'FORBIDDEN' });
    }
    return this.orgVerification.submit(user.id, req);
  }

  /**
   * @deprecated Use REST endpoint: PATCH /org-verification/:id/status
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/setOrgVerificationStatus')
  async setOrgVerificationStatus(
    @Body() req: { id: string; status: string; reviewerNote?: string },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    return this.orgVerification.setStatus(req.id, { status: req.status as any, reviewerNote: req.reviewerNote }, user.id);
  }

  /**
   * @deprecated Use REST endpoint: PATCH /moderation/reports/:id
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/setModerationStatus')
  async setModerationStatus(
    @Body() req: { id: string; status: string; note?: string },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    if (user.role !== UserRole.MODERATOR && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException({ message: 'Only moderator or admin', code: 'FORBIDDEN' });
    }
    return this.moderation.setStatus(req.id, { status: req.status as any, note: req.note }, user.id);
  }

  /**
   * @deprecated Use REST endpoint: POST /certificates/generate
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/generateCertificate')
  async generateCertificate(
    @Body() req: { periodLabel: string; periodStart?: string; periodEnd?: string },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    return this.certificates.generate(user.id, {
      periodLabel: req.periodLabel,
      periodStart: req.periodStart,
      periodEnd: req.periodEnd,
    });
  }

  /**
   * @deprecated Use REST endpoint: GET /admin/audit
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/listAuditEvents')
  async listAuditEvents(
    @Body() req: { actorId?: string; targetType?: string; targetId?: string; page?: { limit?: number; cursor?: string | null } },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenException({ message: 'Admin only', code: 'FORBIDDEN' });
    }
    return this.audit.list({
      actorId: req.actorId,
      targetType: req.targetType,
      targetId: req.targetId,
      limit: req.page?.limit ?? 20,
      cursor: req.page?.cursor ?? undefined,
    });
  }

  /**
   * @deprecated Use REST endpoint: POST /events/track
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/trackEvent')
  async trackEvent(
    @Body() req: { name: string; occurredAt?: string; props?: Record<string, unknown> },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    return this.analytics.track(
      {
        name: req?.name?.trim() || 'UNKNOWN',
        occurredAt: req.occurredAt,
        props: req.props,
      },
      user?.id ?? null,
      user?.role ?? null,
    );
  }

  /**
   * @deprecated Use REST endpoint: PATCH /admin/users/:id/role
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/setUserRole')
  async setUserRole(
    @Body() req: { userId: string; role: string },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    if (user.role !== UserRole.ADMIN) throw new ForbiddenException({ message: 'Admin only', code: 'FORBIDDEN' });
    return this.admin.setUserRole(req.userId, { role: req.role as any }, user.id);
  }

  /**
   * @deprecated Use REST endpoint: PATCH /admin/users/:id/status
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/setUserStatus')
  async setUserStatus(
    @Body() req: { userId: string; status: string },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    if (user.role !== UserRole.ADMIN) throw new ForbiddenException({ message: 'Admin only', code: 'FORBIDDEN' });
    return this.admin.setUserStatus(req.userId, { status: req.status as any }, user.id);
  }

  /**
   * @deprecated Use REST endpoint: PATCH /admin/settings
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/updatePlatformSettings')
  async updatePlatformSettings(
    @Body() req: { settings: { categories?: string[]; maxFilesPerUpload?: number; maxUploadSizeBytes?: number; allowedMimeTypes?: string[]; moderationSettings?: Record<string, unknown> } },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    if (user.role !== UserRole.ADMIN) throw new ForbiddenException({ message: 'Admin only', code: 'FORBIDDEN' });
    return this.admin.updatePlatformSettings(req.settings, user.id);
  }

  /**
   * @deprecated Use REST endpoint: PATCH /admin/opportunities/:id/visibility
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/setOpportunityVisibility')
  async setOpportunityVisibility(
    @Body() req: { opportunityId: string; hidden: boolean; reason?: string },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    if (user.role !== UserRole.ADMIN) throw new ForbiddenException({ message: 'Admin only', code: 'FORBIDDEN' });
    return this.admin.setVisibility(req.opportunityId, { hidden: req.hidden, reason: req.reason }, user.id);
  }

  /**
   * @deprecated Use REST endpoint: GET /admin/analytics/events
   * Migration: 2026-03 — see docs/ARCHITECTURE.md
   */
  @Post('/listProductEvents')
  async listProductEvents(
    @Body() req: { name?: string; actorId?: string; page?: { limit?: number; cursor?: string | null } },
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    if (!user) throw new UnauthorizedException({ message: 'Authentication required', code: 'UNAUTHORIZED' });
    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenException({ message: 'Admin only', code: 'FORBIDDEN' });
    }
    return this.analytics.list({
      name: req.name,
      actorId: req.actorId,
      limit: req.page?.limit ?? 20,
      cursor: req.page?.cursor ?? undefined,
    });
  }

  // Other methods are intentionally not implemented yet.
  // We'll add them when we start real backend integration.
}

