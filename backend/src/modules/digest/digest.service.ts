import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ApplicationStatus, HourEntryStatus, Prisma, UserRole, UserStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MlService } from '../ml/ml.service';
import { OpportunitiesService, type OpportunityResponse } from '../opportunities/opportunities.service';
import { MailService, type MailOpportunityContext } from '../mail/mail.service';
import { EmailLogService, EMAIL_LOG_TYPE } from './email-log.service';

type EmailSkipReason = 'DIGEST_DISABLED' | 'EMAIL_DISABLED';
type DigestSendResult = { sent: boolean; skipped?: boolean; reason?: EmailSkipReason };
type DigestBulkResult = { targets: number; sent: number; skipped?: boolean; reason?: EmailSkipReason };

/** Reads email digest preference from User.settings JSON (no dedicated column). */
export function userWantsEmailNotifications(settings: Prisma.JsonValue | null): boolean {
  if (settings == null || typeof settings !== 'object' || Array.isArray(settings)) {
    return true;
  }
  const s = settings as Record<string, unknown>;
  if (s.emailNotifications === false) return false;
  if (s.emailNotifications === true) return true;
  const n = s.notifications as Record<string, unknown> | undefined;
  if (n && n.email === false) return false;
  if (n && n.email === true) return true;
  return true;
}

@Injectable()
export class DigestService {
  private readonly logger = new Logger(DigestService.name);
  private totalSent = 0;
  private lastSentAt: Date | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mlService: MlService,
    private readonly opportunities: OpportunitiesService,
    private readonly mail: MailService,
    private readonly emailLog: EmailLogService,
  ) {}

  private isDigestEnabled(): boolean {
    return this.mail.isEmailNotificationsEnabled() && process.env.DIGEST_ENABLED === 'true';
  }

  private digestDisabledReason(): EmailSkipReason | null {
    if (process.env.DIGEST_ENABLED !== 'true') return 'DIGEST_DISABLED';
    if (!this.mail.isEmailNotificationsEnabled()) return 'EMAIL_DISABLED';
    return null;
  }

  async getStats(): Promise<{
    totalSent: number;
    lastSentAt: string | null;
    subscribersCount: number;
    emailEnabled: boolean;
    digestEnabled: boolean;
  }> {
    const subscribersCount = await this.countSubscribers();
    return {
      totalSent: this.totalSent,
      lastSentAt: this.lastSentAt?.toISOString() ?? null,
      subscribersCount,
      emailEnabled: this.mail.isEmailNotificationsEnabled(),
      digestEnabled: this.isDigestEnabled(),
    };
  }

  private async countSubscribers(): Promise<number> {
    const rows = await this.prisma.user.findMany({
      where: {
        status: UserStatus.ACTIVE,
        role: UserRole.VOLUNTEER,
      },
      select: { settings: true },
    });
    return rows.filter((r) => userWantsEmailNotifications(r.settings)).length;
  }

  /**
   * ML POST /recommend (see MlService.getRecommendations) — top 5 opportunities for digest.
   */
  async getTopOpportunitiesForDigest(userId: string): Promise<OpportunityResponse[]> {
    const appliedIds = await this.prisma.application
      .findMany({
        where: { volunteerId: userId },
        select: { opportunityId: true },
      })
      .then((rows) => new Set(rows.map((r) => r.opportunityId)));

    const applicationsWithOpp = await this.prisma.application.findMany({
      where: { volunteerId: userId },
      select: { opportunity: { select: { category: true } } },
    });
    const preferredCategories = [
      ...new Set(
        applicationsWithOpp
          .map((a) => a.opportunity?.category)
          .filter((c): c is string => !!c),
      ),
    ];

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { city: true, bio: true, skills: true },
    });

    const all = await this.opportunities.list({ limit: 100, cursor: undefined }, null);
    const notApplied = all.items.filter((o) => !appliedIds.has(o.id));
    const candidateOpps = notApplied.filter((o) => !o.isHidden && !o.isClosed);

    if (candidateOpps.length === 0) {
      return [];
    }

    const userCity = user?.city?.trim();
    const volunteer = {
      userId,
      city: userCity ?? undefined,
      categories: preferredCategories,
      skills: user?.skills ?? [],
      bio: user?.bio ?? undefined,
    };

    const opportunitiesForMl = candidateOpps.map((o) => ({
      id: o.id,
      title: o.title,
      description: o.description,
      city: o.location?.trim() || undefined,
      categories: o.category ? [o.category] : [],
      skills: o.tags ?? [],
    }));

    const mlRows = await this.mlService.getRecommendations({
      volunteer,
      opportunities: opportunitiesForMl,
      topN: 5,
    });

    const byId = new Map(candidateOpps.map((o) => [o.id, o]));
    const ordered: OpportunityResponse[] = [];
    const seen = new Set<string>();
    for (const row of mlRows) {
      const opp = byId.get(row.opportunityId);
      if (opp && !seen.has(opp.id)) {
        seen.add(opp.id);
        ordered.push(opp);
      }
      if (ordered.length >= 5) break;
    }

    if (ordered.length > 0) {
      return ordered.slice(0, 5);
    }

    const fallback = [...candidateOpps].sort((a, b) => {
      let scoreA = 0;
      let scoreB = 0;
      if (preferredCategories.length && preferredCategories.includes(a.category)) scoreA += 2;
      if (preferredCategories.length && preferredCategories.includes(b.category)) scoreB += 2;
      if (userCity && a.location?.toLowerCase().includes(userCity.toLowerCase())) scoreA += 1;
      if (userCity && b.location?.toLowerCase().includes(userCity.toLowerCase())) scoreB += 1;
      return scoreB - scoreA;
    });
    return fallback.slice(0, 5);
  }

  async sendDigestToUser(userId: string): Promise<DigestSendResult> {
    const disabledReason = this.digestDisabledReason();
    if (disabledReason) {
      return { sent: false, skipped: true, reason: disabledReason };
    }
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, status: true, role: true, settings: true },
    });
    if (!user) {
      throw new NotFoundException({ message: 'User not found', code: 'NOT_FOUND' });
    }
    if (user.status !== UserStatus.ACTIVE) {
      return { sent: false };
    }
    if (!userWantsEmailNotifications(user.settings)) {
      return { sent: false, skipped: true, reason: 'EMAIL_DISABLED' };
    }

    const opps = await this.getTopOpportunitiesForDigest(userId);
    if (opps.length === 0) {
      this.logger.warn(`Digest: no opportunities for user ${userId}`);
      return { sent: false };
    }

    const ref = DigestService.weeklyDigestReference();
    if (await this.emailLog.wasEmailSent(user.id, EMAIL_LOG_TYPE.WEEKLY_DIGEST, ref)) {
      return { sent: false, skipped: true };
    }
    const ok = await this.mail.sendDigestEmail(user.email, opps, user.name);
    if (ok) {
      await this.emailLog.logEmail(user.id, EMAIL_LOG_TYPE.WEEKLY_DIGEST, ref);
      this.totalSent += 1;
      this.lastSentAt = new Date();
    }
    return { sent: ok };
  }

  @Cron('0 9 * * 1')
  async sendWeeklyDigests(): Promise<void> {
    const result = await this.runDigestForAllSubscribers();
    if (result.skipped) {
      this.logger.log(`Weekly digest skipped: ${result.reason}`);
      return;
    }
    this.logger.log(`Weekly digest finished: ${result.sent}/${result.targets} sent`);
  }

  private async runDigestForAllSubscribers(): Promise<DigestBulkResult> {
    const disabledReason = this.digestDisabledReason();
    if (disabledReason) {
      return { targets: 0, sent: 0, skipped: true, reason: disabledReason };
    }
    const subscribers = await this.prisma.user.findMany({
      where: {
        status: UserStatus.ACTIVE,
        role: UserRole.VOLUNTEER,
      },
      select: { id: true, email: true, name: true, settings: true },
    });
    const list = subscribers.filter((u) => userWantsEmailNotifications(u.settings));

    let sent = 0;
    const ref = DigestService.weeklyDigestReference();
    for (const u of list) {
      try {
        if (await this.emailLog.wasEmailSent(u.id, EMAIL_LOG_TYPE.WEEKLY_DIGEST, ref)) continue;
        const opps = await this.getTopOpportunitiesForDigest(u.id);
        if (opps.length === 0) continue;
        const ok = await this.mail.sendDigestEmail(u.email, opps, u.name);
        if (ok) {
          await this.emailLog.logEmail(u.id, EMAIL_LOG_TYPE.WEEKLY_DIGEST, ref);
          sent += 1;
          this.totalSent += 1;
        }
      } catch (err) {
        this.logger.error(
          `Weekly digest failed for ${u.id}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
    this.lastSentAt = new Date();
    return { targets: list.length, sent };
  }

  /** Admin test: ML profile from profileUserId, delivered to targetEmail. */
  async sendTestDigest(targetEmail: string, profileUserId: string): Promise<DigestSendResult> {
    const disabledReason = this.digestDisabledReason();
    if (disabledReason) {
      return { sent: false, skipped: true, reason: disabledReason };
    }
    const profile = await this.prisma.user.findUnique({
      where: { id: profileUserId },
      select: { email: true, name: true },
    });
    if (!profile) {
      throw new NotFoundException({ message: 'User not found', code: 'NOT_FOUND' });
    }
    const opps = await this.getTopOpportunitiesForDigest(profileUserId);
    if (opps.length === 0) {
      return { sent: false };
    }
    const ok = await this.mail.sendDigestEmail(targetEmail, opps, profile.name);
    return { sent: ok };
  }

  /** Manual run: send weekly digest to all subscribers (same as cron). */
  async sendWeeklyDigestsNow(): Promise<DigestBulkResult> {
    return this.runDigestForAllSubscribers();
  }

  /** Start of calendar day in the server local timezone. */
  private static startOfLocalDay(d: Date): Date {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  /** YYYY-MM-DD for today + offset days (local). */
  private static localYmdOffset(daysFromToday: number): string {
    const t = DigestService.startOfLocalDay(new Date());
    const x = new Date(t);
    x.setDate(x.getDate() + daysFromToday);
    const y = x.getFullYear();
    const m = String(x.getMonth() + 1).padStart(2, '0');
    const day = String(x.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  private static weeklyDigestReference(d = new Date()): string {
    const start = DigestService.startOfLocalDay(d);
    const daysSinceMonday = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - daysSinceMonday);
    const y = start.getFullYear();
    const m = String(start.getMonth() + 1).padStart(2, '0');
    const day = String(start.getDate()).padStart(2, '0');
    return `weekly:${y}-${m}-${day}`;
  }

  private toMailOpportunity(
    opp: {
      id: string;
      title: string;
      date: string;
      description: string;
      location: string | null;
      organization: { address: string | null; contactEmail: string | null; contactPhone: string | null } | null;
      organizer: { email: string | null; phone: string | null };
    },
    hoursLogged?: number,
  ): MailOpportunityContext {
    return {
      id: opp.id,
      title: opp.title,
      date: opp.date,
      location: opp.location,
      description: opp.description,
      hoursLogged,
      address: opp.organization?.address ?? null,
      contactEmail: opp.organization?.contactEmail ?? opp.organizer.email,
      contactPhone: opp.organization?.contactPhone ?? opp.organizer.phone,
    };
  }

  @Cron('0 18 * * *')
  async sendEventReminders(): Promise<void> {
    if (!this.mail.isEmailNotificationsEnabled()) return;
    const tomorrowYmd = DigestService.localYmdOffset(1);
    const apps = await this.prisma.application.findMany({
      where: {
        status: ApplicationStatus.APPROVED,
        opportunity: {
          date: tomorrowYmd,
          isHidden: false,
          isArchived: { not: true },
        },
      },
      include: {
        volunteer: { select: { id: true, email: true, name: true, settings: true } },
        opportunity: {
          include: {
            organization: { select: { address: true, contactEmail: true, contactPhone: true } },
            organizer: { select: { email: true, phone: true } },
          },
        },
      },
    });

    let sent = 0;
    for (const app of apps) {
      if (!userWantsEmailNotifications(app.volunteer.settings)) continue;
      const ref = app.id;
      if (await this.emailLog.wasEmailSent(app.volunteer.id, EMAIL_LOG_TYPE.EVENT_REMINDER, ref)) continue;
      const ctx = this.toMailOpportunity(app.opportunity);
      const ok = await this.mail.sendEventReminder(app.volunteer.email, app.volunteer.name, ctx);
      if (ok) {
        await this.emailLog.logEmail(app.volunteer.id, EMAIL_LOG_TYPE.EVENT_REMINDER, ref);
        sent += 1;
      }
    }
    this.logger.log(`Event reminders (${tomorrowYmd}): ${sent} email(s) sent`);
  }

  @Cron('0 10 * * *')
  async sendThankYouEmails(): Promise<void> {
    if (!this.mail.isEmailNotificationsEnabled()) return;
    const todayStart = DigestService.startOfLocalDay(new Date());
    const yesterdayStart = new Date(todayStart);
    yesterdayStart.setDate(yesterdayStart.getDate() - 1);

    const apps = await this.prisma.application.findMany({
      where: {
        status: ApplicationStatus.COMPLETED,
        thankYouSent: false,
        completedAt: { gte: yesterdayStart, lt: todayStart },
      },
      include: {
        volunteer: { select: { id: true, email: true, name: true, settings: true } },
        opportunity: {
          include: {
            organization: { select: { address: true, contactEmail: true, contactPhone: true } },
            organizer: { select: { email: true, phone: true } },
          },
        },
      },
    });

    let sent = 0;
    for (const app of apps) {
      if (!userWantsEmailNotifications(app.volunteer.settings)) continue;
      const hoursAgg = await this.prisma.hourEntry.aggregate({
        where: {
          volunteerId: app.volunteerId,
          opportunityId: app.opportunityId,
          status: HourEntryStatus.VERIFIED,
        },
        _sum: { hours: true },
      });
      const hoursLogged = Number(hoursAgg._sum.hours ?? 0);
      const ctx = this.toMailOpportunity(app.opportunity, hoursLogged);
      const ok = await this.mail.sendThankYouEmail(app.volunteer.email, app.volunteer.name, ctx);
      if (ok) {
        await this.prisma.application.update({
          where: { id: app.id },
          data: { thankYouSent: true },
        });
        await this.emailLog.logEmail(app.volunteer.id, EMAIL_LOG_TYPE.THANK_YOU, app.id);
        sent += 1;
      }
    }
    this.logger.log(`Thank-you emails (yesterday completions): ${sent} sent`);
  }

  @Cron('0 12 * * *')
  async sendReviewRequests(): Promise<void> {
    if (!this.mail.isEmailNotificationsEnabled()) return;
    const todayStart = DigestService.startOfLocalDay(new Date());
    const threeDaysAgo = new Date(todayStart);
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
    const twoDaysAgo = new Date(todayStart);
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

    const apps = await this.prisma.application.findMany({
      where: {
        status: ApplicationStatus.COMPLETED,
        reviewRequestSent: false,
        completedAt: { gte: threeDaysAgo, lt: twoDaysAgo },
      },
      include: {
        volunteer: { select: { id: true, email: true, name: true, settings: true } },
        opportunity: {
          include: {
            organization: { select: { address: true, contactEmail: true, contactPhone: true } },
            organizer: { select: { email: true, phone: true } },
          },
        },
      },
    });

    let sent = 0;
    for (const app of apps) {
      if (!userWantsEmailNotifications(app.volunteer.settings)) continue;
      const existing = await this.prisma.review.findUnique({
        where: {
          authorId_opportunityId: { authorId: app.volunteerId, opportunityId: app.opportunityId },
        },
        select: { id: true },
      });
      if (existing) {
        await this.prisma.application.update({
          where: { id: app.id },
          data: { reviewRequestSent: true },
        });
        continue;
      }
      const ctx = this.toMailOpportunity(app.opportunity);
      const ok = await this.mail.sendReviewRequest(app.volunteer.email, app.volunteer.name, ctx);
      if (ok) {
        await this.prisma.application.update({
          where: { id: app.id },
          data: { reviewRequestSent: true },
        });
        await this.emailLog.logEmail(app.volunteer.id, EMAIL_LOG_TYPE.REVIEW_REQUEST, app.id);
        sent += 1;
      }
    }
    this.logger.log(`Review request emails (3-day window): ${sent} sent`);
  }
}
