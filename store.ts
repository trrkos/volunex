import { create } from 'zustand';
import { AuditEvent, PlatformSettings, ProductEvent, User, UserRole, UserStatus, Application, Opportunity, ApplicationStatus, Conversation, Message, ApplicationMethod, ApplicationFormPayload, Attachment, OrgVerificationRequest, OrgVerificationStatus, ModerationReport, ModerationReportStatus, ModerationReportHistoryEntry, ModerationSettings, ModerationTargetType, HourEntry, HourEntryStatus, Certificate, OrgInvite, OrgInviteStatus, OrgMember, OrgMemberRole, OrgConversationAssignment, OrgConversationPriority, OrgQuickReply, OrgConversationMeta, Notification, NotificationType, Review, ReviewTargetType } from './types';
import { DEFAULT_MODERATION_SETTINGS, MOCK_USER_VOLUNTEER, MOCK_USER_ORGANIZER, MOCK_USER_ADMIN, MOCK_USER_MODERATOR, OPPORTUNITIES, APPLICATIONS, MOCK_CONVERSATIONS, USERS, ORG_VERIFICATION_REQUESTS, MODERATION_REPORTS, HOUR_ENTRIES, CERTIFICATES, PLATFORM_SETTINGS, ORG_MEMBERS, ORG_INVITES, ORG_CONVERSATION_ASSIGNMENTS, ORG_QUICK_REPLIES, ORG_CONVERSATION_METAS, NOTIFICATIONS, REVIEWS, AUDIT_EVENTS } from './constants';
import i18n from './i18n';
import { normalizeLocale } from './i18n';
import { ApiError, asApiError, clearAuthToken, fetchMyOrgMembers, getApiClient, logoutFromServer } from './api';
import { getApiErrorMessage } from './utils/apiError';
import type {
  ListConversationsRequest,
  ListConversationsResult,
  ListOpportunitiesRequest,
  ListOpportunitiesResult,
  ListRecommendationsRequest,
  ListRecommendationsResult,
  CreateReviewRequest,
  CreateReviewResult,
  OpportunitySentiment,
} from './api/contracts';

type NotificationPayload = {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  link?: string;
};

const createNotification = (payload: NotificationPayload): Notification => ({
  id: `notif_${Date.now()}_${Math.random().toString(16).slice(2)}`,
  read: false,
  createdAt: new Date().toISOString(),
  ...payload,
});

const getStatusLabel = (status: ApplicationStatus) => {
  return {
    [ApplicationStatus.PENDING]: i18n.t('opportunities.status.pending'),
    [ApplicationStatus.APPROVED]: i18n.t('opportunities.status.approved'),
    [ApplicationStatus.REJECTED]: i18n.t('opportunities.status.rejected'),
    [ApplicationStatus.COMPLETED]: i18n.t('opportunities.status.completed'),
  }[status];
};

interface AppState {
  currentUser: User | null;
  isLoading: boolean;
  authError: string | null;
  locale: string;
  
  // Data Stores
  users: User[];
  opportunities: Opportunity[];
  applications: Application[];
  conversations: Conversation[];
  orgMembers: OrgMember[];
  orgInvites: OrgInvite[];
  orgAssignments: OrgConversationAssignment[];
  orgQuickReplies: OrgQuickReply[];
  orgConversationMetas: OrgConversationMeta[];
  orgVerifications: OrgVerificationRequest[];
  moderationReports: ModerationReport[];
  hourEntries: HourEntry[];
  certificates: Certificate[];
  auditEvents: AuditEvent[];
  productEvents: ProductEvent[];
  platformSettings: PlatformSettings;
  notifications: Notification[];
  reviews: Review[];
  newBadgeCount: number;

  // Auth Actions
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, role: UserRole) => Promise<void>;
  logout: () => void | Promise<void>;
  clearError: () => void;
  setLocale: (locale: string) => void;
  requestPasswordReset: (email: string) => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  resetPassword: (token: string, newPassword: string) => Promise<{ ok: true } | { ok: false; error: ApiError }>;

  // Data Actions
  addOpportunity: (opp: Opportunity) => void;
  listOpportunities: (req: ListOpportunitiesRequest) => Promise<{ ok: true; page: ListOpportunitiesResult } | { ok: false; error: ApiError }>;
  loadOrganizerOpportunities: () => Promise<void>;
  loadOrgMembers: () => Promise<void>;
  listRecommendations: (req: ListRecommendationsRequest) => Promise<{ ok: true; result: ListRecommendationsResult } | { ok: false; error: ApiError }>;
  createReview: (req: CreateReviewRequest) => Promise<{ ok: true; result: CreateReviewResult } | { ok: false; error: ApiError }>;
  loadOpportunitySentiment: (opportunityId: string) => Promise<{ ok: true; sentiment: OpportunitySentiment } | { ok: false; error: ApiError }>;
  listConversations: (req: ListConversationsRequest) => Promise<{ ok: true; page: ListConversationsResult } | { ok: false; error: ApiError }>;
  createOpportunity: (opp: Omit<Opportunity, 'id' | 'spotsFilled'> & { organizationId?: string }) => Promise<{ ok: true; opportunity: Opportunity } | { ok: false; error: ApiError }>;
  updateOpportunity: (
    id: string,
    patch: Partial<Omit<Opportunity, 'id' | 'organizerId' | 'organization' | 'spotsFilled'>>
  ) => Promise<{ ok: true; opportunity: Opportunity } | { ok: false; error: ApiError }>;
  applyToOpportunity: (oppId: string) => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  applyToOpportunityWithForm: (oppId: string, form: ApplicationFormPayload) => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  cancelApplication: (appId: string) => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  updateUserSkills: (skills: string[]) => void;
  updateCurrentUser: (patch: Partial<User>) => void;
  saveCurrentUser: (patch: Partial<User>) => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  ensureConversationForApplication: (app: Application) => void;
  setApplicationStatus: (appId: string, status: ApplicationStatus) => Promise<{ ok: true } | { ok: false; error: ApiError }>;

  // Org verification
  submitOrgVerification: (
    payload: Omit<OrgVerificationRequest, 'id' | 'status' | 'submittedAt' | 'updatedAt'>
  ) => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  setOrgVerificationStatus: (
    id: string,
    status: OrgVerificationStatus,
    reviewerNote?: string
  ) => Promise<{ ok: true } | { ok: false; error: ApiError }>;

  // Moderation
  setModerationStatus: (
    id: string,
    status: ModerationReportStatus,
    note?: string
  ) => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  assignModerationReport: (reportId: string, assignedToUserId?: string) => void;
  addModerationReport: (report: Omit<ModerationReport, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateModerationSettings: (settings: Partial<ModerationSettings>) => void;

  // Hours
  addHourEntry: (entry: Omit<HourEntry, 'id' | 'createdAt' | 'updatedAt'>) => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  setHourEntryStatus: (id: string, status: HourEntryStatus, reviewerNote?: string) => void;
  generateCertificate: (periodLabel: string) => Promise<Certificate | null>;
  
  // Chat Actions
  sendMessage: (conversationId: string, text: string, senderId: string, attachments?: Attachment[]) => Promise<void>;
  updateApplicationStatusInChat: (conversationId: string, status: ApplicationStatus) => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  markConversationAsRead: (conversationId: string) => void;
  markAllConversationsRead: () => void;

  // Admin: users & roles
  setUserRole: (userId: string, role: UserRole) => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  setUserStatus: (userId: string, status: UserStatus) => Promise<{ ok: true } | { ok: false; error: ApiError }>;

  // Admin: opportunities
  setOpportunityVisibility: (opportunityId: string, hidden: boolean, reason?: string) => Promise<{ ok: true } | { ok: false; error: ApiError }>;

  // Admin: platform settings
  updatePlatformSettings: (settings: PlatformSettings) => Promise<{ ok: true } | { ok: false; error: ApiError }>;

  setNewBadgeCount: (n: number) => void;
  incrementNewBadgeCount: () => void;
  loadNewBadgeCount: () => Promise<void>;

  // Org workspace: team & invites
  createOrgInvite: (email: string, role: OrgMemberRole) => Promise<{ ok: true; invite: OrgInvite } | { ok: false; error: ApiError }>;
  revokeOrgInvite: (inviteId: string) => Promise<{ ok: true; invite: OrgInvite } | { ok: false; error: ApiError }>;
  acceptOrgInvite: (token: string) => Promise<{ ok: true } | { ok: false; error: ApiError }>;

  // Org workspace: inbox wow features
  setConversationAssignment: (
    conversationId: string,
    assignedToUserId?: string,
    opts?: { slaDueAt?: string; priority?: OrgConversationPriority }
  ) => Promise<{ ok: true; assignment: OrgConversationAssignment } | { ok: false; error: ApiError }>;
  upsertQuickReply: (title: string, text: string) => Promise<{ ok: true; quickReply: OrgQuickReply } | { ok: false; error: ApiError }>;
  deleteQuickReply: (id: string) => Promise<{ ok: true } | { ok: false; error: ApiError }>;

  updateOrgConversationMeta: (
    conversationId: string,
    patch: Partial<Pick<OrgConversationMeta, 'state' | 'internalNote'>>
  ) => Promise<{ ok: true; meta: OrgConversationMeta } | { ok: false; error: ApiError }>;

  trackEvent: (name: string, props?: Record<string, unknown>) => Promise<{ ok: true; event: ProductEvent } | { ok: false; error: ApiError }>;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addNotification: (notification: Notification) => void;
  addReview: (review: Review) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  currentUser: null,
  isLoading: false,
  authError: null,
  locale: normalizeLocale(i18n.language),
  
  users: USERS,
  opportunities: OPPORTUNITIES,
  applications: APPLICATIONS,
  conversations: MOCK_CONVERSATIONS,
  orgMembers: ORG_MEMBERS,
  orgInvites: ORG_INVITES,
  orgAssignments: ORG_CONVERSATION_ASSIGNMENTS,
  orgQuickReplies: ORG_QUICK_REPLIES,
  orgConversationMetas: ORG_CONVERSATION_METAS,
  orgVerifications: ORG_VERIFICATION_REQUESTS,
  moderationReports: MODERATION_REPORTS,
  hourEntries: HOUR_ENTRIES,
  certificates: CERTIFICATES,
  auditEvents: AUDIT_EVENTS,
  productEvents: [],
  platformSettings: PLATFORM_SETTINGS,
  notifications: NOTIFICATIONS,
  reviews: REVIEWS,
  newBadgeCount: 0,

  setNewBadgeCount: (n) => set({ newBadgeCount: n }),
  incrementNewBadgeCount: () => set((s) => ({ newBadgeCount: s.newBadgeCount + 1 })),
  loadNewBadgeCount: async () => {
    const api = getApiClient();
    try {
      const r = await api.getNewBadgeCount();
      set({ newBadgeCount: r.count });
    } catch {
      set({ newBadgeCount: 0 });
    }
  },

  trackEvent: async (name, props) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const { event } = await api.trackEvent(
        {
          users: snapshot.users,
          opportunities: snapshot.opportunities,
          applications: snapshot.applications,
          conversations: snapshot.conversations,
          orgMembers: snapshot.orgMembers,
          orgInvites: snapshot.orgInvites,
          orgConversationMetas: snapshot.orgConversationMetas,
          productEvents: snapshot.productEvents,
          orgVerifications: snapshot.orgVerifications,
          moderationReports: snapshot.moderationReports,
          hourEntries: snapshot.hourEntries,
          certificates: snapshot.certificates,
          auditEvents: snapshot.auditEvents,
          platformSettings: snapshot.platformSettings,
        },
        snapshot.currentUser,
        { name, props }
      );
      set((state) => ({ productEvents: [event, ...state.productEvents] }));
      return { ok: true as const, event };
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  login: async (email, password) => {
    set({ isLoading: true, authError: null });
    const api = getApiClient();
    if (api.mode === 'http') {
      try {
        const res = await api.login({ email: email.trim().toLowerCase(), password });
        const locale = normalizeLocale(i18n.language);
        const nextUser = { ...res.user, locale };
        set((state) => ({
          currentUser: nextUser,
          users: state.users.some((u) => u.id === nextUser.id)
            ? state.users.map((u) => (u.id === nextUser.id ? { ...u, ...nextUser } : u))
            : [nextUser, ...state.users],
          locale,
          isLoading: false,
          authError: null,
        }));
        if (nextUser.role === UserRole.ORGANIZER) void get().loadOrgMembers();
        if (nextUser.role === UserRole.VOLUNTEER) api.getNewBadgeCount().then((r) => set({ newBadgeCount: r.count })).catch(() => {});
      } catch (e) {
        const err = asApiError(e);
        set({
          authError: getApiErrorMessage(i18n.t, err, { UNKNOWN: 'errors.serverOrNetwork' }),
          isLoading: false,
        });
      }
      return;
    }
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        if (!email.includes('@')) {
          set({ isLoading: false, authError: 'Некорректный email адрес' });
          resolve();
          return;
        }
        if (password.length < 6) {
          set({ isLoading: false, authError: 'Пароль должен быть не менее 6 символов' });
          resolve();
          return;
        }
        const emailNormalized = email.trim().toLowerCase();
        const existing = get().users.find((u) => u.email.trim().toLowerCase() === emailNormalized);
        // Единые логины для mock и для бэкенда (seed): *@volunex.local
        const user =
          existing ??
          (emailNormalized === 'admin@volunex.local'
            ? { ...MOCK_USER_ADMIN, email: emailNormalized }
            : emailNormalized === 'moderator@volunex.local'
              ? { ...MOCK_USER_MODERATOR, email: emailNormalized }
              : emailNormalized === 'organizer@volunex.local'
                ? { ...MOCK_USER_ORGANIZER, email: emailNormalized }
                : emailNormalized === 'volunteer@volunex.local'
                  ? { ...MOCK_USER_VOLUNTEER, email: emailNormalized }
                  : emailNormalized === 'admin@volunex.dev'
                    ? MOCK_USER_ADMIN
                    : emailNormalized === 'moderator@volunex.dev'
                      ? MOCK_USER_MODERATOR
                      : emailNormalized.includes('org')
                        ? { ...MOCK_USER_ORGANIZER, email: emailNormalized }
                        : { ...MOCK_USER_VOLUNTEER, email: emailNormalized });
        const locale = normalizeLocale(i18n.language);
        const nextUser = { ...user, locale };
        set((state) => ({
          currentUser: nextUser,
          users: state.users.some((u) => u.id === nextUser.id)
            ? state.users.map((u) => (u.id === nextUser.id ? { ...u, ...nextUser } : u))
            : [nextUser, ...state.users],
          locale,
          isLoading: false,
        }));
        if (nextUser.role === UserRole.VOLUNTEER) {
          getApiClient().getNewBadgeCount().then((r) => set({ newBadgeCount: r.count })).catch(() => {});
        }
        resolve();
      }, 300);
    });
  },

  register: async (name, email, password, role) => {
    set({ isLoading: true, authError: null });
    const api = getApiClient();
    if (api.mode === 'http') {
      try {
        const res = await api.register({ name, email: email.trim().toLowerCase(), password, role });
        const locale = normalizeLocale(i18n.language);
        const nextUser = { ...res.user, locale };
        set((state) => ({
          currentUser: nextUser,
          users: state.users.some((u) => u.id === nextUser.id)
            ? state.users.map((u) => (u.id === nextUser.id ? { ...u, ...nextUser } : u))
            : [nextUser, ...state.users],
          locale: nextUser.locale ?? 'ru',
          isLoading: false,
          authError: null,
        }));
        if (nextUser.role === UserRole.ORGANIZER) void get().loadOrgMembers();
      } catch (e) {
        const err = asApiError(e);
        set({
          authError: getApiErrorMessage(i18n.t, err, { UNKNOWN: 'errors.serverOrNetwork' }),
          isLoading: false,
        });
      }
      return;
    }
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        if (!email.includes('@')) {
          set({ isLoading: false, authError: 'Некорректный email адрес' });
          resolve();
          return;
        }
        if (password.length < 6) {
          set({ isLoading: false, authError: i18n.t('auth.passwordMin') });
          resolve();
          return;
        }
        const newUser: User = {
          id: `new_${Date.now()}`,
          name: name,
          email: email,
          role: role,
          avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random`,
          skills: [],
          locale: normalizeLocale(i18n.language),
          impactHours: 0,
        };
        set((state) => ({
          currentUser: newUser,
          users: [newUser, ...state.users],
          locale: newUser.locale ?? 'ru',
          isLoading: false,
        }));
        resolve();
      }, 1200);
    });
  },

  logout: async () => {
    const api = getApiClient();
    if (api.mode === 'http') await logoutFromServer();
    else clearAuthToken();
    set({ currentUser: null });
  },
  clearError: () => set({ authError: null }),
  setLocale: (locale) => {
      const next = normalizeLocale(locale);
      i18n.changeLanguage(next);
      try {
        localStorage.setItem('volunex_locale', next);
      } catch {
        // ignore
      }
      set((state) => ({
        locale: next,
        currentUser: state.currentUser ? { ...state.currentUser, locale: next } : state.currentUser
      }));
  },

  requestPasswordReset: async (email) => {
      const api = getApiClient();
      set({ isLoading: true, authError: null });
      try {
        await api.requestPasswordReset({ email });
        set({ isLoading: false });
        return { ok: true as const };
      } catch (e) {
        const error = asApiError(e);
        set({ isLoading: false, authError: getApiErrorMessage(i18n.t, error) });
        return { ok: false as const, error };
      }
  },

  resetPassword: async (token, newPassword) => {
      const api = getApiClient();
      set({ isLoading: true, authError: null });
      try {
        await api.resetPassword({ token, newPassword });
        set({ isLoading: false });
        return { ok: true as const };
      } catch (e) {
        const error = asApiError(e);
        set({ isLoading: false, authError: getApiErrorMessage(i18n.t, error) });
        return { ok: false as const, error };
      }
  },

  setUserRole: async (userId, role) => {
      const api = getApiClient();
      const snapshot = get();
      try {
        const { user, auditEvent } = await api.setUserRole(
          {
            users: snapshot.users,
            opportunities: snapshot.opportunities,
            applications: snapshot.applications,
            conversations: snapshot.conversations,
            orgVerifications: snapshot.orgVerifications,
            moderationReports: snapshot.moderationReports,
            hourEntries: snapshot.hourEntries,
            certificates: snapshot.certificates,
            auditEvents: snapshot.auditEvents,
          },
          snapshot.currentUser,
          { userId, role }
        );
        set((state) => ({
          users: state.users.map((u) => (u.id === user.id ? { ...u, ...user } : u)),
          auditEvents: [auditEvent, ...state.auditEvents],
        }));
        return { ok: true } as const;
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  setUserStatus: async (userId, status) => {
      const api = getApiClient();
      const snapshot = get();
      try {
        const { user, auditEvent } = await api.setUserStatus(
          {
            users: snapshot.users,
            opportunities: snapshot.opportunities,
            applications: snapshot.applications,
            conversations: snapshot.conversations,
            orgVerifications: snapshot.orgVerifications,
            moderationReports: snapshot.moderationReports,
            hourEntries: snapshot.hourEntries,
            certificates: snapshot.certificates,
            auditEvents: snapshot.auditEvents,
          },
          snapshot.currentUser,
          { userId, status }
        );
        set((state) => ({
          users: state.users.map((u) => (u.id === user.id ? { ...u, ...user } : u)),
          auditEvents: [auditEvent, ...state.auditEvents],
        }));
        return { ok: true } as const;
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  setOpportunityVisibility: async (opportunityId, hidden, reason) => {
      const api = getApiClient();
      const snapshot = get();
      try {
        const { opportunity, auditEvent } = await api.setOpportunityVisibility(
          {
            users: snapshot.users,
            opportunities: snapshot.opportunities,
            applications: snapshot.applications,
            conversations: snapshot.conversations,
            orgVerifications: snapshot.orgVerifications,
            moderationReports: snapshot.moderationReports,
            hourEntries: snapshot.hourEntries,
            certificates: snapshot.certificates,
            auditEvents: snapshot.auditEvents,
          },
          snapshot.currentUser,
          { opportunityId, hidden, reason }
        );
        set((state) => ({
          opportunities: state.opportunities.map((o) => (o.id === opportunity.id ? { ...o, ...opportunity } : o)),
          auditEvents: [auditEvent, ...state.auditEvents],
        }));
        return { ok: true } as const;
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  updatePlatformSettings: async (settings) => {
      const api = getApiClient();
      const snapshot = get();
      try {
        const { settings: next, auditEvent } = await api.updatePlatformSettings(
          {
            users: snapshot.users,
            opportunities: snapshot.opportunities,
            applications: snapshot.applications,
            conversations: snapshot.conversations,
            orgVerifications: snapshot.orgVerifications,
            moderationReports: snapshot.moderationReports,
            hourEntries: snapshot.hourEntries,
            certificates: snapshot.certificates,
            auditEvents: snapshot.auditEvents,
            platformSettings: snapshot.platformSettings,
          },
          snapshot.currentUser,
          { settings }
        );
        set((state) => ({
          platformSettings: next,
          auditEvents: [auditEvent, ...state.auditEvents],
        }));
        return { ok: true } as const;
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  createOrgInvite: async (email, role) => {
      const api = getApiClient();
      const snapshot = get();
      const orgId =
        snapshot.orgMembers.find((m) => m.userId === snapshot.currentUser?.id)?.organizationId ??
        (snapshot.currentUser ? `org_${snapshot.currentUser.id}` : 'org_unknown');
      try {
        const { invite, auditEvent } = await api.createOrgInvite(
          {
            users: snapshot.users,
            opportunities: snapshot.opportunities,
            applications: snapshot.applications,
            conversations: snapshot.conversations,
            orgMembers: snapshot.orgMembers,
            orgInvites: snapshot.orgInvites,
            orgVerifications: snapshot.orgVerifications,
            moderationReports: snapshot.moderationReports,
            hourEntries: snapshot.hourEntries,
            certificates: snapshot.certificates,
            auditEvents: snapshot.auditEvents,
            platformSettings: snapshot.platformSettings,
          },
          snapshot.currentUser,
          { organizationId: orgId, email, role }
        );
        set((state) => ({
          orgInvites: [invite, ...state.orgInvites],
          auditEvents: [auditEvent, ...state.auditEvents],
        }));
        return { ok: true as const, invite };
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  revokeOrgInvite: async (inviteId) => {
      const api = getApiClient();
      const snapshot = get();
      try {
        const { invite, auditEvent } = await api.revokeOrgInvite(
          {
            users: snapshot.users,
            opportunities: snapshot.opportunities,
            applications: snapshot.applications,
            conversations: snapshot.conversations,
            orgMembers: snapshot.orgMembers,
            orgInvites: snapshot.orgInvites,
            orgVerifications: snapshot.orgVerifications,
            moderationReports: snapshot.moderationReports,
            hourEntries: snapshot.hourEntries,
            certificates: snapshot.certificates,
            auditEvents: snapshot.auditEvents,
            platformSettings: snapshot.platformSettings,
          },
          snapshot.currentUser,
          { inviteId }
        );
        set((state) => ({
          orgInvites: state.orgInvites.map((i) => (i.id === invite.id ? invite : i)),
          auditEvents: [auditEvent, ...state.auditEvents],
        }));
        return { ok: true as const, invite };
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  acceptOrgInvite: async (token) => {
      const api = getApiClient();
      const snapshot = get();
      try {
        const { invite, member, user, auditEvent } = await api.acceptOrgInvite(
          {
            users: snapshot.users,
            opportunities: snapshot.opportunities,
            applications: snapshot.applications,
            conversations: snapshot.conversations,
            orgMembers: snapshot.orgMembers,
            orgInvites: snapshot.orgInvites,
            orgVerifications: snapshot.orgVerifications,
            moderationReports: snapshot.moderationReports,
            hourEntries: snapshot.hourEntries,
            certificates: snapshot.certificates,
            auditEvents: snapshot.auditEvents,
            platformSettings: snapshot.platformSettings,
          },
          snapshot.currentUser,
          { token }
        );
        set((state) => ({
          orgInvites: state.orgInvites.map((i) => (i.id === invite.id ? invite : i)),
          orgMembers: state.orgMembers.some((m) => m.organizationId === member.organizationId && m.userId === member.userId)
            ? state.orgMembers
            : [member, ...state.orgMembers],
          users: state.users.map((u) => (u.id === user.id ? { ...u, ...user } : u)),
          currentUser: state.currentUser?.id === user.id ? { ...state.currentUser, ...user } : state.currentUser,
          auditEvents: [auditEvent, ...state.auditEvents],
        }));
        return { ok: true } as const;
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  setConversationAssignment: async (conversationId, assignedToUserId, opts) => {
      const snapshot = get();
      const me = snapshot.currentUser;
      if (!me) return { ok: false as const, error: new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 }) };

      const orgId =
        snapshot.orgMembers.find((m) => m.userId === me.id)?.organizationId ??
        `org_${me.id}`;
      const myRole = snapshot.orgMembers.find((m) => m.organizationId === orgId && m.userId === me.id)?.role ?? null;
      const canWrite = myRole && myRole !== OrgMemberRole.VIEWER;
      if (!canWrite) return { ok: false as const, error: new ApiError('Forbidden', 'FORBIDDEN', { status: 403 }) };

      const conv = snapshot.conversations.find((c) => c.id === conversationId);
      if (!conv) return { ok: false as const, error: new ApiError('Not found', 'NOT_FOUND', { status: 404 }) };

      const id = `oa_${Date.now()}_${Math.random().toString(16).slice(2)}`;
      const assignment: OrgConversationAssignment = {
        id,
        organizationId: orgId,
        conversationId,
        assignedToUserId: assignedToUserId || undefined,
        assignedByUserId: me.id,
        assignedAt: new Date().toISOString(),
        slaDueAt: opts?.slaDueAt,
        priority: opts?.priority,
      };

      const auditEvent: AuditEvent = {
        id: `aud_${Date.now()}_${Math.random().toString(16).slice(2)}`,
        actorId: me.id,
        actorRole: me.role,
        action: 'SET_CONVERSATION_ASSIGNMENT',
        targetType: 'ORG_ASSIGNMENT',
        targetId: assignment.id,
        details: { conversationId, assignedToUserId: assignment.assignedToUserId, slaDueAt: assignment.slaDueAt, priority: assignment.priority },
        createdAt: new Date().toISOString(),
      };

      set((state) => {
        const prev = state.orgAssignments.find((a) => a.organizationId === orgId && a.conversationId === conversationId);
        const nextAssignments = prev
          ? state.orgAssignments.map((a) => (a.id === prev.id ? { ...assignment, id: prev.id } : a))
          : [assignment, ...state.orgAssignments];
        const actual = prev ? ({ ...assignment, id: prev.id } as OrgConversationAssignment) : assignment;
        return {
          orgAssignments: nextAssignments,
          auditEvents: [auditEvent, ...state.auditEvents],
          // return actual through closure (handled by caller via get() read) - but we keep state only
        };
      });

      const actual = get().orgAssignments.find((a) => a.organizationId === orgId && a.conversationId === conversationId) ?? assignment;
      void get().trackEvent('CONVERSATION_ASSIGNMENT_SET', {
        conversationId,
        organizationId: orgId,
        assignedToUserId: actual.assignedToUserId ?? null,
        slaDueAt: actual.slaDueAt ?? null,
        priority: actual.priority ?? null,
      });
      return { ok: true as const, assignment: actual };
  },

  upsertQuickReply: async (title, text) => {
      const snapshot = get();
      const me = snapshot.currentUser;
      if (!me) return { ok: false as const, error: new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 }) };
      const orgId =
        snapshot.orgMembers.find((m) => m.userId === me.id)?.organizationId ??
        `org_${me.id}`;
      const myRole = snapshot.orgMembers.find((m) => m.organizationId === orgId && m.userId === me.id)?.role ?? null;
      const canWrite = myRole && myRole !== OrgMemberRole.VIEWER;
      if (!canWrite) return { ok: false as const, error: new ApiError('Forbidden', 'FORBIDDEN', { status: 403 }) };

      const cleanTitle = title.trim();
      const cleanText = text.trim();
      if (!cleanTitle || !cleanText) return { ok: false as const, error: new ApiError('Validation', 'VALIDATION', { status: 400 }) };

      const existing = snapshot.orgQuickReplies.find((q) => q.organizationId === orgId && q.title.toLowerCase() === cleanTitle.toLowerCase());
      const quickReply: OrgQuickReply = existing
        ? { ...existing, title: cleanTitle, text: cleanText }
        : {
            id: `oq_${Date.now()}_${Math.random().toString(16).slice(2)}`,
            organizationId: orgId,
            title: cleanTitle,
            text: cleanText,
            createdByUserId: me.id,
            createdAt: new Date().toISOString(),
          };

      const auditEvent: AuditEvent = {
        id: `aud_${Date.now()}_${Math.random().toString(16).slice(2)}`,
        actorId: me.id,
        actorRole: me.role,
        action: existing ? 'UPDATE_ORG_QUICK_REPLY' : 'CREATE_ORG_QUICK_REPLY',
        targetType: 'ORG_QUICK_REPLY',
        targetId: quickReply.id,
        details: { title: quickReply.title },
        createdAt: new Date().toISOString(),
      };

      set((state) => ({
        orgQuickReplies: existing
          ? state.orgQuickReplies.map((q) => (q.id === quickReply.id ? quickReply : q))
          : [quickReply, ...state.orgQuickReplies],
        auditEvents: [auditEvent, ...state.auditEvents],
      }));

      return { ok: true as const, quickReply };
  },

  deleteQuickReply: async (id) => {
      const snapshot = get();
      const me = snapshot.currentUser;
      if (!me) return { ok: false as const, error: new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 }) };
      const orgId =
        snapshot.orgMembers.find((m) => m.userId === me.id)?.organizationId ??
        `org_${me.id}`;
      const myRole = snapshot.orgMembers.find((m) => m.organizationId === orgId && m.userId === me.id)?.role ?? null;
      const canWrite = myRole && myRole !== OrgMemberRole.VIEWER;
      if (!canWrite) return { ok: false as const, error: new ApiError('Forbidden', 'FORBIDDEN', { status: 403 }) };

      const found = snapshot.orgQuickReplies.find((q) => q.id === id);
      if (!found) return { ok: false as const, error: new ApiError('Not found', 'NOT_FOUND', { status: 404 }) };

      const auditEvent: AuditEvent = {
        id: `aud_${Date.now()}_${Math.random().toString(16).slice(2)}`,
        actorId: me.id,
        actorRole: me.role,
        action: 'DELETE_ORG_QUICK_REPLY',
        targetType: 'ORG_QUICK_REPLY',
        targetId: id,
        details: { title: found.title },
        createdAt: new Date().toISOString(),
      };

      set((state) => ({
        orgQuickReplies: state.orgQuickReplies.filter((q) => q.id !== id),
        auditEvents: [auditEvent, ...state.auditEvents],
      }));
      return { ok: true as const };
  },

  updateOrgConversationMeta: async (conversationId, patch) => {
      const api = getApiClient();
      const snapshot = get();
      const me = snapshot.currentUser;
      if (!me) return { ok: false as const, error: new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 }) };

      const orgId =
        snapshot.orgMembers.find((m) => m.userId === me.id)?.organizationId ??
        `org_${me.id}`;

      try {
        const { meta, auditEvent } = await api.updateOrgConversationMeta(
          {
            users: snapshot.users,
            opportunities: snapshot.opportunities,
            applications: snapshot.applications,
            conversations: snapshot.conversations,
            orgMembers: snapshot.orgMembers,
            orgInvites: snapshot.orgInvites,
            orgConversationMetas: snapshot.orgConversationMetas,
            orgVerifications: snapshot.orgVerifications,
            moderationReports: snapshot.moderationReports,
            hourEntries: snapshot.hourEntries,
            certificates: snapshot.certificates,
            auditEvents: snapshot.auditEvents,
            platformSettings: snapshot.platformSettings,
          },
          me,
          { organizationId: orgId, conversationId, patch }
        );

        set((state) => ({
          orgConversationMetas: state.orgConversationMetas.some((m) => m.id === meta.id)
            ? state.orgConversationMetas.map((m) => (m.id === meta.id ? meta : m))
            : [meta, ...state.orgConversationMetas],
          auditEvents: [auditEvent, ...state.auditEvents],
        }));
        void get().trackEvent('CONVERSATION_META_UPDATE', {
          conversationId,
          organizationId: orgId,
          patch,
          metaId: meta.id,
        });
        return { ok: true as const, meta };
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  // --- Data Logic ---

  addOpportunity: (opp) => {
    set((state) => ({
        opportunities: [opp, ...state.opportunities]
    }));
  },

  listOpportunities: async (req) => {
      const api = getApiClient();
      const snapshot = get();
      try {
        const page = await api.listOpportunities(
          {
            users: snapshot.users,
            opportunities: snapshot.opportunities,
            applications: snapshot.applications,
            conversations: snapshot.conversations,
            orgMembers: snapshot.orgMembers,
            orgInvites: snapshot.orgInvites,
            orgConversationMetas: snapshot.orgConversationMetas,
            productEvents: snapshot.productEvents,
            orgVerifications: snapshot.orgVerifications,
            moderationReports: snapshot.moderationReports,
            hourEntries: snapshot.hourEntries,
            certificates: snapshot.certificates,
            auditEvents: snapshot.auditEvents,
            platformSettings: snapshot.platformSettings,
          },
          snapshot.currentUser,
          req
        );
        return { ok: true as const, page };
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  loadOrganizerOpportunities: async () => {
      const snapshot = get();
      const me = snapshot.currentUser;
      if (!me || me.role !== UserRole.ORGANIZER) return;
      const api = getApiClient();
      try {
        const page = await api.listOpportunities(
          {
            users: snapshot.users,
            opportunities: snapshot.opportunities,
            applications: snapshot.applications,
            conversations: snapshot.conversations,
            orgMembers: snapshot.orgMembers,
            orgInvites: snapshot.orgInvites,
            orgConversationMetas: snapshot.orgConversationMetas,
            productEvents: snapshot.productEvents,
            orgVerifications: snapshot.orgVerifications,
            moderationReports: snapshot.moderationReports,
            hourEntries: snapshot.hourEntries,
            certificates: snapshot.certificates,
            auditEvents: snapshot.auditEvents,
            platformSettings: snapshot.platformSettings,
          },
          me,
          { organizerId: me.id, page: { limit: 200 } }
        );
        const incoming = page.items;
        set((state) => {
          const byId = new Map(state.opportunities.map((o) => [o.id, o]));
          incoming.forEach((o) => byId.set(o.id, o));
          return { opportunities: [...byId.values()] };
        });
      } catch {
        // ignore
      }
  },

  loadOrgMembers: async () => {
      if (getApiClient().mode !== 'http') return;
      const me = get().currentUser;
      if (!me || me.role !== UserRole.ORGANIZER) return;
      try {
        const { members, users } = await fetchMyOrgMembers();
        set((state) => {
          const usersById = new Map(state.users.map((u) => [u.id, u]));
          users.forEach((u) => usersById.set(u.id, { ...usersById.get(u.id), ...u }));
          return {
            orgMembers: members,
            users: [...usersById.values()],
          };
        });
      } catch {
        // ignore
      }
  },

  listRecommendations: async (req) => {
      const api = getApiClient();
      const snapshot = get();
      try {
        const result = await api.listRecommendations(
          {
            users: snapshot.users,
            opportunities: snapshot.opportunities,
            applications: snapshot.applications,
            conversations: snapshot.conversations,
            orgMembers: snapshot.orgMembers,
            orgInvites: snapshot.orgInvites,
            orgConversationMetas: snapshot.orgConversationMetas,
            productEvents: snapshot.productEvents,
            orgVerifications: snapshot.orgVerifications,
            moderationReports: snapshot.moderationReports,
            hourEntries: snapshot.hourEntries,
            certificates: snapshot.certificates,
            auditEvents: snapshot.auditEvents,
            platformSettings: snapshot.platformSettings,
          },
          snapshot.currentUser,
          req,
        );
        return { ok: true as const, result };
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  createReview: async (req) => {
      const api = getApiClient();
      const snapshot = get();
      try {
        const result = await api.createReview(
          {
            users: snapshot.users,
            opportunities: snapshot.opportunities,
            applications: snapshot.applications,
            conversations: snapshot.conversations,
            orgMembers: snapshot.orgMembers,
            orgInvites: snapshot.orgInvites,
            orgConversationMetas: snapshot.orgConversationMetas,
            productEvents: snapshot.productEvents,
            orgVerifications: snapshot.orgVerifications,
            moderationReports: snapshot.moderationReports,
            hourEntries: snapshot.hourEntries,
            certificates: snapshot.certificates,
            auditEvents: snapshot.auditEvents,
            platformSettings: snapshot.platformSettings,
          },
          snapshot.currentUser,
          req,
        );
        if (snapshot.currentUser) {
          const review: Review = {
            id: result.id,
            authorId: snapshot.currentUser.id,
            targetId: req.opportunityId,
            targetType: ReviewTargetType.ORGANIZATION,
            opportunityId: req.opportunityId,
            rating: req.rating,
            text: req.text ?? undefined,
            createdAt: new Date().toISOString(),
          };
          set({ reviews: [review, ...get().reviews] });
        }
        return { ok: true as const, result };
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  loadOpportunitySentiment: async (opportunityId) => {
      const api = getApiClient();
      const snapshot = get();
      try {
        const sentiment = await api.getOpportunitySentiment(
          {
            users: snapshot.users,
            opportunities: snapshot.opportunities,
            applications: snapshot.applications,
            conversations: snapshot.conversations,
            orgMembers: snapshot.orgMembers,
            orgInvites: snapshot.orgInvites,
            orgConversationMetas: snapshot.orgConversationMetas,
            productEvents: snapshot.productEvents,
            orgVerifications: snapshot.orgVerifications,
            moderationReports: snapshot.moderationReports,
            hourEntries: snapshot.hourEntries,
            certificates: snapshot.certificates,
            auditEvents: snapshot.auditEvents,
            platformSettings: snapshot.platformSettings,
          },
          snapshot.currentUser,
          opportunityId,
        );
        return { ok: true as const, sentiment };
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  listConversations: async (req) => {
      const api = getApiClient();
      const snapshot = get();
      try {
        const page = await api.listConversations(
          {
            users: snapshot.users,
            opportunities: snapshot.opportunities,
            applications: snapshot.applications,
            conversations: snapshot.conversations,
            orgMembers: snapshot.orgMembers,
            orgInvites: snapshot.orgInvites,
            orgConversationMetas: snapshot.orgConversationMetas,
            productEvents: snapshot.productEvents,
            orgVerifications: snapshot.orgVerifications,
            moderationReports: snapshot.moderationReports,
            hourEntries: snapshot.hourEntries,
            certificates: snapshot.certificates,
            auditEvents: snapshot.auditEvents,
            platformSettings: snapshot.platformSettings,
          },
          snapshot.currentUser,
          req
        );
        return { ok: true as const, page };
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  createOpportunity: async (opp) => {
      const api = getApiClient();
      const snapshot = get();
      try {
        const { opportunity } = await api.createOpportunity(
          {
            users: snapshot.users,
            opportunities: snapshot.opportunities,
            applications: snapshot.applications,
            conversations: snapshot.conversations,
            orgVerifications: snapshot.orgVerifications,
            moderationReports: snapshot.moderationReports,
            hourEntries: snapshot.hourEntries,
            certificates: snapshot.certificates,
            auditEvents: snapshot.auditEvents,
            platformSettings: snapshot.platformSettings,
          },
          snapshot.currentUser,
          opp
        );
        set((state) => ({ opportunities: [opportunity, ...state.opportunities] }));
        return { ok: true as const, opportunity };
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  updateOpportunity: async (id, patch) => {
      const api = getApiClient();
      const snapshot = get();
      try {
        const { opportunity } = await api.updateOpportunity(
          {
            users: snapshot.users,
            opportunities: snapshot.opportunities,
            applications: snapshot.applications,
            conversations: snapshot.conversations,
            orgVerifications: snapshot.orgVerifications,
            moderationReports: snapshot.moderationReports,
            hourEntries: snapshot.hourEntries,
            certificates: snapshot.certificates,
            auditEvents: snapshot.auditEvents,
            platformSettings: snapshot.platformSettings,
          },
          snapshot.currentUser,
          { id, patch }
        );
        set((state) => ({
          opportunities: state.opportunities.map((o) => (o.id === id ? { ...o, ...opportunity } : o)),
        }));
        return { ok: true as const, opportunity };
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  applyToOpportunity: async (oppId) => {
      const api = getApiClient();
      const { currentUser, applications, opportunities, conversations, users, orgVerifications, moderationReports, hourEntries, certificates } = get();
      try {
        const { application, conversation } = await api.applyToOpportunity(
          { users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates },
          currentUser,
          { opportunityId: oppId, method: ApplicationMethod.ONE_CLICK }
        );

        set((state) => ({
          applications: [application, ...state.applications],
          conversations: state.conversations.some(c => c.applicationId === application.id)
            ? state.conversations
            : [conversation, ...state.conversations]
        }));
        const opp = opportunities.find((o) => o.id === oppId);
        if (opp && currentUser) {
          get().addNotification(
            createNotification({
              userId: currentUser.id,
              type: NotificationType.SYSTEM,
              title: i18n.t('notifications.events.applicationSentTitle', { title: opp.title }),
              body: i18n.t('notifications.events.applicationSentBody'),
              link: '/my-applications',
            })
          );
          get().addNotification(
            createNotification({
              userId: opp.organizerId,
              type: NotificationType.APPLICATION_STATUS_CHANGED,
              title: i18n.t('notifications.events.newApplicationTitle', { title: opp.title }),
              body: i18n.t('notifications.events.newApplicationBody'),
              link: `/org/opportunities/${opp.id}/applicants`,
            })
          );
        }
        void get().trackEvent('APPLICATION_SUBMIT', {
          method: 'ONE_CLICK',
          opportunityId: oppId,
          applicationId: application.id,
          conversationId: conversation.id,
        });
        return { ok: true } as const;
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  applyToOpportunityWithForm: async (oppId, form) => {
      const api = getApiClient();
      const { currentUser, applications, opportunities, conversations, users, orgVerifications, moderationReports, hourEntries, certificates } = get();
      try {
        const { application, conversation } = await api.applyToOpportunity(
          { users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates },
          currentUser,
          { opportunityId: oppId, method: ApplicationMethod.FORM, form }
        );

        set((state) => ({
          applications: [application, ...state.applications],
          conversations: state.conversations.some(c => c.applicationId === application.id)
            ? state.conversations
            : [conversation, ...state.conversations]
        }));
        const opp = opportunities.find((o) => o.id === oppId);
        if (opp && currentUser) {
          get().addNotification(
            createNotification({
              userId: currentUser.id,
              type: NotificationType.SYSTEM,
              title: i18n.t('notifications.events.applicationSentTitle', { title: opp.title }),
              body: i18n.t('notifications.events.applicationSentBody'),
              link: '/my-applications',
            })
          );
          get().addNotification(
            createNotification({
              userId: opp.organizerId,
              type: NotificationType.APPLICATION_STATUS_CHANGED,
              title: i18n.t('notifications.events.newApplicationTitle', { title: opp.title }),
              body: i18n.t('notifications.events.newApplicationBody'),
              link: `/org/opportunities/${opp.id}/applicants`,
            })
          );
        }
        void get().trackEvent('APPLICATION_SUBMIT', {
          method: 'FORM',
          opportunityId: oppId,
          applicationId: application.id,
          conversationId: conversation.id,
        });
        return { ok: true } as const;
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  cancelApplication: async (appId) => {
      const api = getApiClient();
      const { currentUser, users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates } = get();
      try {
        await api.cancelApplication(
          { users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates },
          currentUser,
          { applicationId: appId }
        );
        set((state) => ({
          applications: state.applications.filter(a => a.id !== appId),
          conversations: state.conversations.filter(c => c.applicationId !== appId)
        }));
        const app = applications.find((a) => a.id === appId);
        const opp = app ? opportunities.find((o) => o.id === app.opportunityId) : null;
        if (app && opp) {
          get().addNotification(
            createNotification({
              userId: opp.organizerId,
              type: NotificationType.APPLICATION_STATUS_CHANGED,
              title: i18n.t('notifications.events.applicationCanceledTitle', { title: opp.title }),
              body: i18n.t('notifications.events.applicationCanceledBody'),
              link: `/org/opportunities/${opp.id}/applicants`,
            })
          );
        }
        return { ok: true } as const;
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  updateUserSkills: (skills) => {
      set((state) => ({
          currentUser: state.currentUser ? { ...state.currentUser, skills } : null
      }));
  },

  updateCurrentUser: (patch) => {
      set((state) => {
        if (!state.currentUser) return state;
        const nextUser: User = {
          ...state.currentUser,
          ...patch,
          settings: patch.settings ? { ...(state.currentUser.settings ?? {}), ...patch.settings } : state.currentUser.settings,
        };
        return {
          ...state,
          currentUser: nextUser,
          users: state.users.some(u => u.id === nextUser.id)
            ? state.users.map(u => u.id === nextUser.id ? { ...u, ...nextUser } : u)
            : [nextUser, ...state.users]
        };
      });
  },

  saveCurrentUser: async (patch) => {
      const api = getApiClient();
      const snapshot = get();
      try {
        const { user } = await api.updateMe(
          {
            users: snapshot.users,
            opportunities: snapshot.opportunities,
            applications: snapshot.applications,
            conversations: snapshot.conversations,
            orgVerifications: snapshot.orgVerifications,
            moderationReports: snapshot.moderationReports,
            hourEntries: snapshot.hourEntries,
            certificates: snapshot.certificates,
          },
          snapshot.currentUser,
          patch
        );
        set((state) => ({
          currentUser: user,
          users: state.users.some(u => u.id === user.id)
            ? state.users.map(u => u.id === user.id ? { ...u, ...user } : u)
            : [user, ...state.users],
        }));
        return { ok: true } as const;
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  // --- Chat Logic ---

  ensureConversationForApplication: (app) => {
      const { currentUser, conversations, opportunities } = get();
      if (!currentUser) return;
      if (conversations.some(c => c.applicationId === app.id)) return;

      const opp = opportunities.find(o => o.id === app.opportunityId);
      if (!opp) return;

      const volunteerName = app.volunteerName ?? (currentUser.role === UserRole.VOLUNTEER ? currentUser.name : 'Volunteer');
      const volunteerAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(volunteerName)}&background=random`;
      const organizerId = opp.organizerId ?? `org_${opp.id}`;
      const organizerName = opp.organization;
      const organizerAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(opp.organization)}&background=random`;

      const newConversation: Conversation = {
          id: `c_${Date.now()}`,
          applicationId: app.id,
          volunteerId: app.volunteerId,
          volunteerName,
          volunteerAvatar,
          organizerId,
          organizerName,
          organizerAvatar,
          opportunityId: opp.id,
          opportunityTitle: opp.title,
          applicationStatus: app.status,
          unread: false,
          messages: [
              {
                  id: `sys_${Date.now()}`,
                  senderId: 'system',
                  text: i18n.t('messages.system.applied'),
                  timestamp: i18n.t('messages.system.now'),
                  isSystem: true
              }
          ]
      };

      set((state) => ({
          conversations: [newConversation, ...state.conversations]
      }));
  },

  setApplicationStatus: async (appId, status) => {
      const { applications } = get();
      const app = applications.find(a => a.id === appId);
      if (!app) return { ok: false as const, error: new ApiError('Not found', 'NOT_FOUND', { status: 404 }) };

      // ensure conversation exists first (mock expects it)
      get().ensureConversationForApplication({ ...app, status });

      const api = getApiClient();
      const snapshot = get();
      try {
        const { application, conversation } = await api.updateApplicationStatus(
          { users: snapshot.users, opportunities: snapshot.opportunities, applications: snapshot.applications, conversations: snapshot.conversations, orgVerifications: snapshot.orgVerifications, moderationReports: snapshot.moderationReports, hourEntries: snapshot.hourEntries, certificates: snapshot.certificates },
          { applicationId: appId, status }
        );

        set((state) => ({
          applications: state.applications.map(a => a.id === appId ? application : a),
          conversations: state.conversations.map(c => c.applicationId === appId ? conversation : c),
        }));
        const opp = snapshot.opportunities.find((o) => o.id === application.opportunityId);
        if (opp) {
          get().addNotification(
            createNotification({
              userId: application.volunteerId,
              type: NotificationType.APPLICATION_STATUS_CHANGED,
              title: i18n.t('notifications.events.applicationStatusTitle', { title: opp.title }),
              body: i18n.t('notifications.events.applicationStatusBody', { status: getStatusLabel(application.status) }),
              link: '/my-applications',
            })
          );
        }
        return { ok: true } as const;
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  sendMessage: async (conversationId, text, senderId, attachments) => {
      const api = getApiClient();
      const snapshot = get();
      try {
        const { message } = await api.sendMessage(
          { users: snapshot.users, opportunities: snapshot.opportunities, applications: snapshot.applications, conversations: snapshot.conversations, orgVerifications: snapshot.orgVerifications, moderationReports: snapshot.moderationReports, hourEntries: snapshot.hourEntries, certificates: snapshot.certificates },
          { conversationId, senderId, text, attachments }
        );
        set((state) => ({
          conversations: state.conversations.map((c) => {
            if (c.id !== conversationId) return c;
            return {
              ...c,
              messages: [...c.messages, message],
              unread: senderId !== state.currentUser?.id,
            };
          }),
        }));
        const conv = snapshot.conversations.find((c) => c.id === conversationId);
        if (conv) {
          const senderName = senderId === conv.volunteerId ? conv.volunteerName : conv.organizerName;
          const recipientId = senderId === conv.volunteerId ? conv.organizerId : conv.volunteerId;
          const snippet = text.length > 80 ? `${text.slice(0, 77)}...` : text;
          get().addNotification(
            createNotification({
              userId: recipientId,
              type: NotificationType.NEW_MESSAGE,
              title: i18n.t('notifications.events.newMessageTitle', { name: senderName }),
              body: i18n.t('notifications.events.newMessageBody', { text: snippet }),
              link: `/messages?c=${conversationId}`,
            })
          );
        }
        void get().trackEvent('MESSAGE_SEND', {
          conversationId,
          hasAttachments: !!(attachments && attachments.length),
          textLen: text?.length ?? 0,
        });
      } catch {
        // ignore (demo)
      }
  },

  updateApplicationStatusInChat: async (conversationId, status) => {
      const api = getApiClient();
      const snapshot = get();
      const conv = snapshot.conversations.find(c => c.id === conversationId);
      if (!conv) return { ok: false as const, error: new ApiError('Not found', 'NOT_FOUND', { status: 404 }) };
      try {
        const { application, conversation } = await api.updateApplicationStatus(
          { users: snapshot.users, opportunities: snapshot.opportunities, applications: snapshot.applications, conversations: snapshot.conversations, orgVerifications: snapshot.orgVerifications, moderationReports: snapshot.moderationReports, hourEntries: snapshot.hourEntries, certificates: snapshot.certificates },
          { applicationId: conv.applicationId, status }
        );

        set((state) => ({
          conversations: state.conversations.map(c => c.id === conversationId ? conversation : c),
          applications: state.applications.map(a => a.id === conv.applicationId ? application : a),
        }));
        return { ok: true } as const;
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  markConversationAsRead: (conversationId) => {
      set((state) => ({
          conversations: state.conversations.map(c => 
              c.id === conversationId ? { ...c, unread: false } : c
          )
      }));
  },

  markAllConversationsRead: () => {
      const { currentUser, orgMembers } = get();
      if (!currentUser) return;
      const orgId =
        orgMembers.find((m) => m.userId === currentUser.id)?.organizationId ?? `org_${currentUser.id}`;
      const orgOwnerUserId =
        orgMembers.find((m) => m.organizationId === orgId && m.role === OrgMemberRole.OWNER)?.userId ?? currentUser.id;
      set((state) => ({
        conversations: state.conversations.map((c) => {
          const canRead =
            currentUser.role === UserRole.VOLUNTEER
              ? c.volunteerId === currentUser.id
              : c.organizerId === orgOwnerUserId;
          return canRead ? { ...c, unread: false } : c;
        }),
      }));
  },

  // --- Org verification ---
  submitOrgVerification: async (payload) => {
      const api = getApiClient();
      const { currentUser, users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates } = get();
      try {
        const { request } = await api.submitOrgVerification(
          { users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates },
          currentUser,
          payload
        );
        set((state) => ({ orgVerifications: [request, ...state.orgVerifications] }));
        return { ok: true } as const;
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },
  setOrgVerificationStatus: async (id, status, reviewerNote) => {
      const api = getApiClient();
      const snapshot = get();
      try {
        const { request } = await api.setOrgVerificationStatus(
          {
            users: snapshot.users,
            opportunities: snapshot.opportunities,
            applications: snapshot.applications,
            conversations: snapshot.conversations,
            orgVerifications: snapshot.orgVerifications,
            moderationReports: snapshot.moderationReports,
            hourEntries: snapshot.hourEntries,
            certificates: snapshot.certificates,
            auditEvents: snapshot.auditEvents,
          },
          snapshot.currentUser,
          { id, status, reviewerNote }
        );
        const prev = snapshot.orgVerifications.find((r) => r.id === id);
        const auditEvent: AuditEvent = {
          id: `aud_${Date.now()}_${Math.random().toString(16).slice(2)}`,
          actorId: snapshot.currentUser?.id ?? 'unknown',
          actorRole: snapshot.currentUser?.role ?? UserRole.GUEST,
          action: 'SET_ORG_VERIFICATION_STATUS',
          targetType: 'ORG_VERIFICATION',
          targetId: id,
          details: { from: prev?.status, to: status },
          createdAt: new Date().toISOString(),
        };
        set((state) => ({
          orgVerifications: state.orgVerifications.map((r) => (r.id === id ? request : r)),
          auditEvents: [auditEvent, ...state.auditEvents],
        }));
        return { ok: true } as const;
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },

  // --- Moderation ---
  setModerationStatus: async (id, status, note) => {
      const api = getApiClient();
      const { currentUser, users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates } = get();
      try {
        const { report } = await api.setModerationStatus(
          { users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates },
          currentUser,
          { id, status, note }
        );
        set((state) => ({
          moderationReports: state.moderationReports.map((r) => (r.id === id ? report : r)),
        }));
        return { ok: true } as const;
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },
  assignModerationReport: (reportId, assignedToUserId) => {
      const { currentUser, users, moderationReports } = get();
      if (!currentUser || ![UserRole.ADMIN, UserRole.MODERATOR].includes(currentUser.role)) return;
      const found = moderationReports.find((r) => r.id === reportId);
      if (!found) return;
      const assignee = assignedToUserId ? users.find((u) => u.id === assignedToUserId) : null;
      const historyEntry: ModerationReportHistoryEntry = {
        id: `mh_${Date.now()}_${Math.random().toString(16).slice(2)}`,
        reportId,
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'ASSIGNED',
        note: assignee ? assignee.name : undefined,
        createdAt: new Date().toISOString(),
      };
      const history = [...(found.history ?? []), historyEntry];
      set((state) => ({
        moderationReports: state.moderationReports.map((r) =>
          r.id === reportId ? { ...r, assignedToUserId: assignedToUserId ?? undefined, history, updatedAt: new Date().toISOString() } : r
        ),
      }));
  },
  addModerationReport: (report) => {
      set((state) => {
        const now = new Date().toISOString();
        const next: ModerationReport = {
          ...report,
          id: `rep_${Date.now()}`,
          createdAt: now,
          updatedAt: now,
        };
        const moderators = state.users.filter(
          (u) => u.role === UserRole.ADMIN || u.role === UserRole.MODERATOR
        );
        return { moderationReports: [next, ...state.moderationReports] };
      });
      const state = get();
      const moderators = state.users.filter(
        (u) => u.role === UserRole.ADMIN || u.role === UserRole.MODERATOR
      );
      const targetLabel = report.targetLabel ?? report.targetType;
      const title = state.locale === 'ru'
        ? `Новая жалоба: ${targetLabel}`
        : `New report: ${targetLabel}`;
      const body = report.reason ?? report.details ?? '';
      moderators.forEach((m) => {
        if (m.id !== report.reporterId) {
          get().addNotification(
            createNotification({
              userId: m.id,
              type: NotificationType.NEW_MODERATION_REPORT,
              title,
              body,
              link: '/#/moderation',
            })
          );
        }
      });
  },
  updateModerationSettings: (settings) => {
      set((state) => {
        const current = state.platformSettings?.moderationSettings ?? DEFAULT_MODERATION_SETTINGS;
        const next: ModerationSettings = { ...DEFAULT_MODERATION_SETTINGS, ...current, ...settings };
        return {
          platformSettings: {
            ...state.platformSettings,
            moderationSettings: next,
          },
        };
      });
  },

  // --- Hours ---
  addHourEntry: async (entry) => {
      const api = getApiClient();
      const { currentUser, users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates } = get();
      try {
        const { entry: created } = await api.addHourEntry(
          { users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates },
          currentUser,
          entry
        );
        set((state) => ({ hourEntries: [created, ...state.hourEntries] }));
        return { ok: true } as const;
      } catch (e) {
        return { ok: false as const, error: asApiError(e) };
      }
  },
  setHourEntryStatus: (id, status, reviewerNote) => {
      set((state) => ({
        hourEntries: state.hourEntries.map((h) =>
          h.id === id ? { ...h, status, reviewerNote, updatedAt: new Date().toISOString() } : h
        ),
      }));
  },
  generateCertificate: async (periodLabel) => {
      const api = getApiClient();
      const { currentUser, users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates } = get();
      try {
        const { certificate } = await api.generateCertificate(
          { users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates },
          currentUser,
          { periodLabel }
        );
        if (certificate) set((state) => ({ certificates: [certificate, ...state.certificates] }));
        return certificate;
      } catch {
        return null;
      }
  },

  markNotificationRead: (id) => {
      set((state) => ({
        notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      }));
  },

  markAllNotificationsRead: () => {
      set((state) => {
        const currentUserId = state.currentUser?.id;
        if (!currentUserId) return state;
        return {
          notifications: state.notifications.map((n) =>
            n.userId === currentUserId ? { ...n, read: true } : n
          ),
        };
      });
  },

  addNotification: (notification) => {
      set((state) => ({
        notifications: [notification, ...state.notifications],
      }));
  },

  addReview: (review) => {
      set((state) => ({
        reviews: [review, ...state.reviews],
      }));
      void get().trackEvent('REVIEW_CREATE', {
        reviewId: review.id,
        targetId: review.targetId,
        targetType: review.targetType,
        rating: review.rating,
        opportunityId: review.opportunityId,
      });
  },
}));