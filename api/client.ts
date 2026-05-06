import type {
  AddHourEntryRequest,
  AddHourEntryResult,
  AcceptOrgInviteRequest,
  AcceptOrgInviteResult,
  ApiSnapshot,
  ApplyToOpportunityRequest,
  ApplyToOpportunityResult,
  CancelApplicationRequest,
  CancelApplicationResult,
  CreateOrgInviteRequest,
  CreateOrgInviteResult,
  CreateOpportunityRequest,
  CreateOpportunityResult,
  GenerateCertificateRequest,
  GenerateCertificateResult,
  GetAbComparisonResult,
  GetMyBadgesResult,
  SkillGraphResponse,
  GetUserBadgesResult,
  GetNewBadgeCountResult,
  ActivityForecast,
  JourneyHeatmapResult,
  JourneyStats,
  JourneyTimelineResult,
  JourneyCategoriesResult,
  RevokeOrgInviteRequest,
  RevokeOrgInviteResult,
  SendMessageRequest,
  SendMessageResult,
  ListMessagesRequest,
  ListMessagesResult,
  MarkConversationReadResult,
  EnsureConversationForApplicationRequest,
  EnsureConversationForApplicationResult,
  SetModerationStatusRequest,
  SetModerationStatusResult,
  AssignModerationReportRequest,
  AssignModerationReportResult,
  CreateModerationReportRequest,
  CreateModerationReportResult,
  ListModerationReportsRequest,
  ListModerationReportsResult,
  SetOrgVerificationStatusRequest,
  SetOrgVerificationStatusResult,
  SetHourEntryStatusRequest,
  SetHourEntryStatusResult,
  UpdateOpportunityRequest,
  UpdateOpportunityResult,
  SetUserRoleRequest,
  SetUserRoleResult,
  SetUserStatusRequest,
  SetUserStatusResult,
  SetOpportunityVisibilityRequest,
  SetOpportunityVisibilityResult,
  UpdatePlatformSettingsRequest,
  UpdatePlatformSettingsResult,
  SubmitOrgVerificationRequest,
  SubmitOrgVerificationResult,
  UpdateApplicationStatusRequest,
  UpdateApplicationStatusResult,
  UpdateMeRequest,
  UpdateMeResult,
  RequestPasswordResetRequest,
  RequestPasswordResetResult,
  ResetPasswordRequest,
  ResetPasswordResult,
  LoginRequest,
  LoginResult,
  RegisterRequest,
  RegisterResult,
  UpdateOrgConversationMetaRequest,
  UpdateOrgConversationMetaResult,
  ListOpportunitiesRequest,
  ListOpportunitiesResult,
  ListRecommendationsRequest,
  ListRecommendationsResult,
  AssistantChatRequest,
  AssistantChatResult,
  CreateReviewRequest,
  CreateReviewResult,
  OpportunitySentiment,
  ListApplicationsRequest,
  ListApplicationsResult,
  ListConversationsRequest,
  ListConversationsResult,
  ListAuditEventsRequest,
  ListAuditEventsResult,
  ListNotificationsResult,
  MarkAllNotificationsReadResult,
  TrackEventRequest,
  TrackEventResult,
  ListProductEventsRequest,
  ListProductEventsResult,
} from './contracts';
import type { Notification, Opportunity, User, UserRole } from '../types';
import { NOTIFICATIONS, USERS } from '../constants';
import { ApiError } from './errors';
import {
  mockAddHourEntry,
  mockSetHourEntryStatus,
  mockApplyToOpportunity,
  mockCancelApplication,
  mockAcceptOrgInvite,
  mockCreateOrgInvite,
  mockCreateOpportunity,
  mockGenerateCertificate,
  mockRevokeOrgInvite,
  mockSendMessage,
  mockSetModerationStatus,
  mockAssignModerationReport,
  mockCreateModerationReport,
  mockListModerationReports,
  mockSetOrgVerificationStatus,
  mockSetUserRole,
  mockSetUserStatus,
  mockSetOpportunityVisibility,
  mockUpdatePlatformSettings,
  mockSubmitOrgVerification,
  mockUpdateOpportunity,
  mockUpdateApplicationStatus,
  mockUpdateMe,
  mockRequestPasswordReset,
  mockResetPassword,
  mockUpdateOrgConversationMeta,
  mockListOpportunities,
  mockListRecommendations,
  mockCreateReview,
  mockGetOpportunitySentiment,
  mockListApplications,
  mockListConversations,
  mockListMessages,
  mockMarkConversationRead,
  mockEnsureConversationForApplication,
  mockListAuditEvents,
  mockTrackEvent,
  mockListProductEvents,
  mockGetAbComparison,
  mockGetMyBadges,
  mockGetUserBadges,
  mockMarkBadgesSeen,
  mockGetNewBadgeCount,
} from './mock';

export type ApiMode = 'mock' | 'http';

export interface ApiClient {
  mode: ApiMode;

  applyToOpportunity: (snapshot: ApiSnapshot, currentUser: User | null, req: ApplyToOpportunityRequest) => Promise<ApplyToOpportunityResult>;
  cancelApplication: (snapshot: ApiSnapshot, currentUser: User | null, req: CancelApplicationRequest) => Promise<CancelApplicationResult>;
  updateApplicationStatus: (snapshot: ApiSnapshot, req: UpdateApplicationStatusRequest) => Promise<UpdateApplicationStatusResult>;

  createOpportunity: (snapshot: ApiSnapshot, currentUser: User | null, req: CreateOpportunityRequest) => Promise<CreateOpportunityResult>;
  updateOpportunity: (snapshot: ApiSnapshot, currentUser: User | null, req: UpdateOpportunityRequest) => Promise<UpdateOpportunityResult>;

  sendMessage: (snapshot: ApiSnapshot, req: SendMessageRequest) => Promise<SendMessageResult>;
  listMessages: (snapshot: ApiSnapshot, currentUser: User | null, req: ListMessagesRequest) => Promise<ListMessagesResult>;
  markConversationRead: (snapshot: ApiSnapshot, currentUser: User | null, conversationId: string) => Promise<MarkConversationReadResult>;
  ensureConversationForApplication: (snapshot: ApiSnapshot, currentUser: User | null, req: EnsureConversationForApplicationRequest) => Promise<EnsureConversationForApplicationResult>;
  updateMe: (snapshot: ApiSnapshot, currentUser: User | null, patch: UpdateMeRequest) => Promise<UpdateMeResult>;
  requestPasswordReset: (req: RequestPasswordResetRequest) => Promise<RequestPasswordResetResult>;
  resetPassword: (req: ResetPasswordRequest) => Promise<ResetPasswordResult>;

  login: (req: LoginRequest) => Promise<LoginResult>;
  register: (req: RegisterRequest) => Promise<RegisterResult>;

  submitOrgVerification: (snapshot: ApiSnapshot, currentUser: User | null, req: SubmitOrgVerificationRequest) => Promise<SubmitOrgVerificationResult>;
  setOrgVerificationStatus: (snapshot: ApiSnapshot, currentUser: User | null, req: SetOrgVerificationStatusRequest) => Promise<SetOrgVerificationStatusResult>;

  setModerationStatus: (snapshot: ApiSnapshot, currentUser: User | null, req: SetModerationStatusRequest) => Promise<SetModerationStatusResult>;
  assignModerationReport: (snapshot: ApiSnapshot, currentUser: User | null, req: AssignModerationReportRequest) => Promise<AssignModerationReportResult>;
  createModerationReport: (snapshot: ApiSnapshot, currentUser: User | null, req: CreateModerationReportRequest) => Promise<CreateModerationReportResult>;
  listModerationReports: (snapshot: ApiSnapshot, currentUser: User | null, req: ListModerationReportsRequest) => Promise<ListModerationReportsResult>;

  addHourEntry: (snapshot: ApiSnapshot, currentUser: User | null, req: AddHourEntryRequest) => Promise<AddHourEntryResult>;
  setHourEntryStatus: (snapshot: ApiSnapshot, currentUser: User | null, req: SetHourEntryStatusRequest) => Promise<SetHourEntryStatusResult>;
  generateCertificate: (snapshot: ApiSnapshot, currentUser: User | null, req: GenerateCertificateRequest) => Promise<GenerateCertificateResult>;

  setUserRole: (snapshot: ApiSnapshot, currentUser: User | null, req: SetUserRoleRequest) => Promise<SetUserRoleResult>;
  setUserStatus: (snapshot: ApiSnapshot, currentUser: User | null, req: SetUserStatusRequest) => Promise<SetUserStatusResult>;

  setOpportunityVisibility: (
    snapshot: ApiSnapshot,
    currentUser: User | null,
    req: SetOpportunityVisibilityRequest
  ) => Promise<SetOpportunityVisibilityResult>;

  updatePlatformSettings: (
    snapshot: ApiSnapshot,
    currentUser: User | null,
    req: UpdatePlatformSettingsRequest
  ) => Promise<UpdatePlatformSettingsResult>;

  createOrgInvite: (snapshot: ApiSnapshot, currentUser: User | null, req: CreateOrgInviteRequest) => Promise<CreateOrgInviteResult>;
  revokeOrgInvite: (snapshot: ApiSnapshot, currentUser: User | null, req: RevokeOrgInviteRequest) => Promise<RevokeOrgInviteResult>;
  acceptOrgInvite: (snapshot: ApiSnapshot, currentUser: User | null, req: AcceptOrgInviteRequest) => Promise<AcceptOrgInviteResult>;

  updateOrgConversationMeta: (
    snapshot: ApiSnapshot,
    currentUser: User | null,
    req: UpdateOrgConversationMetaRequest
  ) => Promise<UpdateOrgConversationMetaResult>;

  // Lists (backend-ready)
  getOpportunity: (snapshot: ApiSnapshot, currentUser: User | null, id: string) => Promise<Opportunity>;
  listOpportunities: (snapshot: ApiSnapshot, currentUser: User | null, req: ListOpportunitiesRequest) => Promise<ListOpportunitiesResult>;
  listRecommendations: (snapshot: ApiSnapshot, currentUser: User | null, req: ListRecommendationsRequest) => Promise<ListRecommendationsResult>;
  createReview: (snapshot: ApiSnapshot, currentUser: User | null, req: CreateReviewRequest) => Promise<CreateReviewResult>;
  getOpportunitySentiment: (snapshot: ApiSnapshot, currentUser: User | null, opportunityId: string) => Promise<OpportunitySentiment>;
  listApplications: (snapshot: ApiSnapshot, currentUser: User | null, req: ListApplicationsRequest) => Promise<ListApplicationsResult>;
  listConversations: (snapshot: ApiSnapshot, currentUser: User | null, req: ListConversationsRequest) => Promise<ListConversationsResult>;
  listAuditEvents: (snapshot: ApiSnapshot, currentUser: User | null, req: ListAuditEventsRequest) => Promise<ListAuditEventsResult>;

  trackEvent: (snapshot: ApiSnapshot, currentUser: User | null, req: TrackEventRequest) => Promise<TrackEventResult>;
  listProductEvents: (snapshot: ApiSnapshot, currentUser: User | null, req: ListProductEventsRequest) => Promise<ListProductEventsResult>;

  getAbComparison: (volunteerId?: string) => Promise<GetAbComparisonResult>;

  getMyBadges: () => Promise<GetMyBadgesResult>;
  getUser: (userId: string) => Promise<User>;
  getUserBadges: (userId: string) => Promise<GetUserBadgesResult>;
  markBadgesSeen: () => Promise<{ ok: boolean }>;
  getNewBadgeCount: () => Promise<GetNewBadgeCountResult>;
  listNotifications: () => Promise<ListNotificationsResult>;
  markNotificationRead: (id: string) => Promise<Notification>;
  markAllNotificationsRead: () => Promise<MarkAllNotificationsReadResult>;

  getJourneyHeatmap: (userId: string) => Promise<JourneyHeatmapResult>;
  getJourneyStats: (userId: string) => Promise<JourneyStats>;
  getJourneyTimeline: (userId: string, limit?: number, offset?: number) => Promise<JourneyTimelineResult>;
  getJourneyCategories: (userId: string) => Promise<JourneyCategoriesResult>;

  getActivityForecast: () => Promise<ActivityForecast>;

  getSkillGraph: (userId?: string) => Promise<SkillGraphResponse>;
}

// Cookie-only auth: JWT lives in HttpOnly cookies; legacy browser token keys are only cleared below.
export const AUTH_TOKEN_KEY = 'volunex_access_token';
export const REFRESH_TOKEN_KEY = 'volunex_refresh_token';
let onUnauthorizedCb: (() => void) | null = null;

function removeLegacyStoredTokens(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      localStorage.removeItem('auth_token');
      localStorage.removeItem('refresh_token');
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(AUTH_TOKEN_KEY);
      sessionStorage.removeItem(REFRESH_TOKEN_KEY);
      sessionStorage.removeItem('auth_token');
      sessionStorage.removeItem('refresh_token');
    }
  } catch {
    // ignore storage access errors
  }
}

export function getStoredRefreshToken(): string | null {
  return null;
}

export function setAuthToken(_token: string | null): void {
  removeLegacyStoredTokens();
}

export function setRefreshToken(_token: string | null): void {
  removeLegacyStoredTokens();
}

export function clearAuthToken(): void {
  removeLegacyStoredTokens();
}

/** Returns current access token for authenticated API calls (e.g. export download). */
export function getAuthToken(): string | null {
  return null;
}

export function getAuthHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
  return { ...extraHeaders };
}

/** Вызывает POST /auth/logout для инвалидации refresh-токена на сервере, затем очищает токены локально. Не бросает ошибку при падении запроса. */
export async function logoutFromServer(): Promise<void> {
  try {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch (e) {
    console.warn('Logout API call failed:', e);
  }
  clearAuthToken();
}

export function setOnUnauthorized(cb: () => void): void {
  onUnauthorizedCb = cb;
}

export async function assistantChat(req: AssistantChatRequest): Promise<AssistantChatResult> {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const request = () => fetch(`${baseUrl}/assistant/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(req),
  });
  let res = await request();
  if (res.status === 401) {
    await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({}),
    }).catch(() => null);
    res = await request();
  }
  if (res.status === 401) onUnauthorizedCb?.();
  if (!res.ok) throw new ApiError('Assistant request failed', 'UNKNOWN', { status: res.status });
  return res.json();
}

/** HTTP only: GET /analytics/organizer. Returns opportunities with application stats for the current organizer. */
export async function fetchOrganizerStats(): Promise<{
  opportunities: Array<{
    id: string;
    title: string;
    totalApplications: number;
    byStatus: { pending: number; approved: number; rejected: number };
    fillRate: number | null;
  }>;
}> {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}/analytics/organizer`, {
    method: 'GET',
    credentials: 'include',
  });
  if (res.status === 401) onUnauthorizedCb?.();
  if (!res.ok) throw new ApiError('Failed to load stats', 'NETWORK', { status: res.status });
  return res.json();
}

export interface OrganizerFunnelOpportunity {
  opportunityId: string;
  title: string;
  funnel: {
    views: number;
    applications: number;
    accepted: number;
    attended: number;
    reviewed: number;
  };
  conversionRates: {
    viewToApply: number;
    applyToAccept: number;
    acceptToAttend: number;
    attendToReview: number;
  };
  avgTimeToApprove: number;
  dropOffStage: string;
}

/** HTTP only: GET /analytics/organizer/funnel. Returns funnel metrics for organizer opportunities. */
export async function fetchOrganizerFunnel(
  opportunityId?: string
): Promise<{ opportunities: OrganizerFunnelOpportunity[] }> {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const qs = opportunityId ? `?opportunityId=${encodeURIComponent(opportunityId)}` : '';
  const res = await fetch(`${baseUrl}/analytics/organizer/funnel${qs}`, {
    method: 'GET',
    credentials: 'include',
  });
  if (res.status === 401) onUnauthorizedCb?.();
  if (!res.ok) throw new ApiError('Failed to load funnel', 'NETWORK', { status: res.status });
  return res.json();
}

export interface MlSettings {
  bertWeight: number;
  cfWeight: number;
  rulesWeight: number;
}

/** HTTP only: GET /admin/ml-settings. Returns ML recommender weights (defaults if not set). */
export async function fetchMlSettings(): Promise<MlSettings> {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}/admin/ml-settings`, {
    method: 'GET',
    credentials: 'include',
  });
  if (res.status === 401) onUnauthorizedCb?.();
  if (!res.ok) throw new ApiError('Failed to load ML settings', 'NETWORK', { status: res.status });
  return res.json();
}

/** HTTP only: POST /admin/ml-settings. Weights must sum to 1.0. */
export async function updateMlSettings(settings: MlSettings): Promise<void> {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}/admin/ml-settings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(settings),
  });
  if (res.status === 401) onUnauthorizedCb?.();
  if (!res.ok) {
    const payload = await res.json().catch(() => null);
    const code = (payload?.code as ApiError['code']) ?? 'UNKNOWN';
    throw new ApiError(
      (payload?.message as string) ?? 'Failed to update ML settings',
      code,
      { status: res.status }
    );
  }
}

/** HTTP only: GET /organizations/my/members. Returns org members and user stubs for the current user's organization. */
export async function fetchMyOrgMembers(): Promise<{ members: import('../types').OrgMember[]; users: User[] }> {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}/organizations/my/members`, {
    method: 'GET',
    credentials: 'include',
  });
  if (res.status === 401) {
    onUnauthorizedCb?.();
  }
  if (!res.ok) return { members: [], users: [] };
  const raw = (await res.json()) as Array<{
    id: string;
    organizationId: string;
    userId: string;
    role: string;
    addedAt: string;
    user?: { id: string; name: string; email: string; avatar?: string | null };
  }>;
  const members: import('../types').OrgMember[] = raw.map((r) => ({
    id: r.id,
    organizationId: r.organizationId,
    userId: r.userId,
    role: r.role as import('../types').OrgMemberRole,
    addedAt: typeof r.addedAt === 'string' ? r.addedAt : (r.addedAt as unknown as Date)?.toISOString?.() ?? '',
  }));
  const users: User[] = raw
    .filter((r) => r.user)
    .map((r) => ({
      id: r.user!.id,
      name: r.user!.name,
      email: r.user!.email,
      role: 'VOLUNTEER' as import('../types').UserRole,
      status: 'ACTIVE' as import('../types').UserStatus,
      avatar: r.user!.avatar ?? '',
      skills: [],
    }));
  return { members, users };
}

/** HTTP only: GET /admin/users. Used by admin-only controls that need real backend user ids. */
export async function fetchAdminUsers(params: { role?: UserRole; q?: string; limit?: number } = {}): Promise<User[]> {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const search = new URLSearchParams();
  if (params.role) search.set('role', params.role);
  if (params.q) search.set('q', params.q);
  search.set('limit', String(params.limit ?? 100));
  const res = await fetch(`${baseUrl}/admin/users?${search.toString()}`, {
    method: 'GET',
    credentials: 'include',
  });
  if (res.status === 401) {
    onUnauthorizedCb?.();
  }
  if (!res.ok) return [];
  const data = (await res.json()) as { items?: unknown[] } | unknown[];
  const items = Array.isArray(data) ? data : Array.isArray(data.items) ? data.items : [];
  return items.map(mapBackendUser);
}

function createMockClient(): ApiClient {
  let mockNotifications = NOTIFICATIONS.map((notification) => ({ ...notification }));

  return {
    mode: 'mock',
    applyToOpportunity: async (snapshot, currentUser, req) => mockApplyToOpportunity(snapshot, currentUser, req),
    cancelApplication: async (snapshot, currentUser, req) => mockCancelApplication(snapshot, currentUser, req),
    updateApplicationStatus: async (snapshot, req) => mockUpdateApplicationStatus(snapshot, req),
    createOpportunity: async (snapshot, currentUser, req) => mockCreateOpportunity(snapshot, currentUser, req),
    updateOpportunity: async (snapshot, currentUser, req) => mockUpdateOpportunity(snapshot, currentUser, req),
    sendMessage: async (snapshot, req) => mockSendMessage(snapshot, req),
    listMessages: async (snapshot, currentUser, req) => mockListMessages(snapshot, currentUser, req),
    markConversationRead: async (snapshot, currentUser, conversationId) => mockMarkConversationRead(snapshot, currentUser, conversationId),
    ensureConversationForApplication: async (snapshot, currentUser, req) => mockEnsureConversationForApplication(snapshot, currentUser, req),
    updateMe: async (snapshot, currentUser, patch) => mockUpdateMe(snapshot, currentUser, patch),
    requestPasswordReset: async (req) => mockRequestPasswordReset(req),
    resetPassword: async (req) => mockResetPassword(req),
    login: async () => {
      throw new ApiError('Use store login in mock mode', 'UNKNOWN', {});
    },
    register: async () => {
      throw new ApiError('Use store register in mock mode', 'UNKNOWN', {});
    },
    submitOrgVerification: async (snapshot, currentUser, req) => mockSubmitOrgVerification(snapshot, currentUser, req),
    setOrgVerificationStatus: async (snapshot, currentUser, req) => mockSetOrgVerificationStatus(snapshot, currentUser, req),
    setModerationStatus: async (snapshot, currentUser, req) => mockSetModerationStatus(snapshot, currentUser, req),
    assignModerationReport: async (snapshot, currentUser, req) => mockAssignModerationReport(snapshot, currentUser, req),
    createModerationReport: async (snapshot, currentUser, req) => mockCreateModerationReport(snapshot, currentUser, req),
    listModerationReports: async (snapshot, currentUser, req) => mockListModerationReports(snapshot, currentUser, req),
    addHourEntry: async (snapshot, currentUser, req) => mockAddHourEntry(snapshot, currentUser, req),
    setHourEntryStatus: async (snapshot, currentUser, req) => mockSetHourEntryStatus(snapshot, currentUser, req),
    generateCertificate: async (snapshot, currentUser, req) => mockGenerateCertificate(snapshot, currentUser, req),
    setUserRole: async (snapshot, currentUser, req) => mockSetUserRole(snapshot, currentUser, req),
    setUserStatus: async (snapshot, currentUser, req) => mockSetUserStatus(snapshot, currentUser, req),
    setOpportunityVisibility: async (snapshot, currentUser, req) => mockSetOpportunityVisibility(snapshot, currentUser, req),
    updatePlatformSettings: async (snapshot, currentUser, req) => mockUpdatePlatformSettings(snapshot, currentUser, req),
    createOrgInvite: async (snapshot, currentUser, req) => mockCreateOrgInvite(snapshot, currentUser, req),
    revokeOrgInvite: async (snapshot, currentUser, req) => mockRevokeOrgInvite(snapshot, currentUser, req),
    acceptOrgInvite: async (snapshot, currentUser, req) => mockAcceptOrgInvite(snapshot, currentUser, req),
    updateOrgConversationMeta: async (snapshot, currentUser, req) => mockUpdateOrgConversationMeta(snapshot, currentUser, req),
    getOpportunity: async (snapshot, _currentUser, id) => {
      const opportunity = snapshot.opportunities.find((opp) => opp.id === id);
      if (!opportunity) throw new ApiError('Opportunity not found', 'NOT_FOUND', { status: 404 });
      return opportunity;
    },
    listOpportunities: async (snapshot, currentUser, req) => mockListOpportunities(snapshot, currentUser, req),
    listRecommendations: async (snapshot, currentUser, req) => mockListRecommendations(snapshot, currentUser, req),
    createReview: async (snapshot, currentUser, req) => mockCreateReview(snapshot, currentUser, req),
    getOpportunitySentiment: async (snapshot, currentUser, opportunityId) =>
      mockGetOpportunitySentiment(snapshot, currentUser, opportunityId),
    listApplications: async (snapshot, currentUser, req) => mockListApplications(snapshot, currentUser, req),
    listConversations: async (snapshot, currentUser, req) => mockListConversations(snapshot, currentUser, req),
    listAuditEvents: async (snapshot, currentUser, req) => mockListAuditEvents(snapshot, currentUser, req),
    trackEvent: async (snapshot, currentUser, req) => mockTrackEvent(snapshot, currentUser, req),
    listProductEvents: async (snapshot, currentUser, req) => mockListProductEvents(snapshot, currentUser, req),
    getAbComparison: async (volunteerId) => mockGetAbComparison(volunteerId),
    getMyBadges: async () => mockGetMyBadges(),
    getUser: async (userId) => {
      const user = USERS.find((u) => u.id === userId);
      if (!user) throw new ApiError('User not found', 'NOT_FOUND', { status: 404 });
      return user;
    },
    getUserBadges: async (userId) => mockGetUserBadges(userId),
    markBadgesSeen: async () => mockMarkBadgesSeen(),
    getNewBadgeCount: async () => mockGetNewBadgeCount(),
    listNotifications: async () => ({ items: mockNotifications, nextCursor: null }),
    markNotificationRead: async (id) => {
      const found = mockNotifications.find((n) => n.id === id);
      if (!found) {
        return {
          id,
          userId: '',
          type: 'SYSTEM' as Notification['type'],
          title: '',
          read: true,
          createdAt: new Date().toISOString(),
        };
      }
      const updated = { ...found, read: true };
      mockNotifications = mockNotifications.map((n) => (n.id === id ? updated : n));
      return updated;
    },
    markAllNotificationsRead: async () => {
      mockNotifications = mockNotifications.map((notification) => ({ ...notification, read: true }));
      return { ok: true };
    },
    getJourneyHeatmap: async () => [],
    getJourneyStats: async () => ({
      totalHours: 0,
      totalProjects: 0,
      totalCities: 0,
      certificatesCount: 0,
      co2Saved: 0,
      mealsEquivalent: 0,
      treesPlanted: 0,
    }),
    getJourneyTimeline: async () => [],
    getJourneyCategories: async () => [],
    getActivityForecast: async () => ({
      predictions: [],
      trend: 'stable' as const,
      peakMonth: '',
      totalPredictedHours: 0,
      insights: [],
    }),
    getSkillGraph: async () => ({
      nodes: [],
      edges: [],
      totalSkills: 0,
      dominantSkill: '',
    }),
  };
}

function mapBackendUser(u: unknown): User {
  const user = u as User & { avatar?: string | null };
  return { ...user, avatar: user.avatar ?? '' };
}

function normalizeOpportunityResult(value: unknown): CreateOpportunityResult {
  if (value && typeof value === 'object' && 'opportunity' in value) {
    return value as CreateOpportunityResult;
  }
  return { opportunity: value as CreateOpportunityResult['opportunity'] };
}

function createHttpClient(): ApiClient {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');

  const statusToCode = (status: number): ApiError['code'] => {
    if (status === 400) return 'VALIDATION';
    if (status === 401) return 'UNAUTHORIZED';
    if (status === 403) return 'FORBIDDEN';
    if (status === 404) return 'NOT_FOUND';
    if (status === 409) return 'CONFLICT';
    return 'UNKNOWN';
  };

  let refreshPromise: Promise<boolean> | null = null;
  const refreshSession = async (): Promise<boolean> => {
    refreshPromise ??= fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({}),
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
    return refreshPromise;
  };

  const retryAfterRefresh = async (
    res: Response,
    retry: () => Promise<Response>,
  ): Promise<Response> => {
    if (res.status !== 401) return res;
    const refreshed = await refreshSession();
    return refreshed ? retry() : res;
  };

  const parseError = async (res: Response): Promise<never> => {
    let payload: unknown = null;
    try {
      payload = await res.json();
    } catch {
      payload = await res.text().catch(() => null);
    }
    const code = (payload && typeof payload === 'object' && typeof (payload as { code?: string }).code === 'string'
      ? (payload as { code: string }).code
      : null) as ApiError['code'] | null;
    throw new ApiError(
      (payload && typeof payload === 'object' && typeof (payload as { message?: string }).message === 'string'
        ? (payload as { message: string }).message
        : 'Request failed') as string,
      code ?? statusToCode(res.status),
      { status: res.status, details: payload }
    );
  };

  const restGet = async <T>(path: string, params?: Record<string, string | number | undefined | null>): Promise<T> => {
    const search = new URLSearchParams();
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== '') search.set(k, String(v));
      }
    }
    const qs = search.toString();
    const url = `${baseUrl}${path}${qs ? `?${qs}` : ''}`;
    let res = await fetch(url, { method: 'GET', credentials: 'include' });
    res = await retryAfterRefresh(res, () => fetch(url, { method: 'GET', credentials: 'include' }));
    if (res.status === 401) onUnauthorizedCb?.();
    if (!res.ok) await parseError(res);
    return (await res.json()) as T;
  };

  const restPost = async <T>(path: string, body: unknown): Promise<T> => {
    const request = () => fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(body ?? {}),
    });
    let res = await request();
    res = await retryAfterRefresh(res, request);
    if (res.status === 401) onUnauthorizedCb?.();
    if (!res.ok) await parseError(res);
    return (await res.json()) as T;
  };

  const restPatch = async <T>(path: string, body: unknown): Promise<T> => {
    const request = () => fetch(`${baseUrl}${path}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(body ?? {}),
    });
    let res = await request();
    res = await retryAfterRefresh(res, request);
    if (res.status === 401) onUnauthorizedCb?.();
    if (!res.ok) await parseError(res);
    return (await res.json()) as T;
  };

  const authFetch = async <T>(path: string, body: unknown): Promise<T> => {
    let res: Response;
    try {
      res = await fetch(`${baseUrl}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body ?? {}),
      });
    } catch (e) {
      throw new ApiError(
        e instanceof Error ? e.message : 'Network error',
        'NETWORK',
        { details: e }
      );
    }
    if (!res.ok) {
      let payload: unknown = null;
      try {
        payload = await res.json();
      } catch {
        payload = await res.text().catch(() => null);
      }
      const code = (payload && typeof payload === 'object' && typeof (payload as { code?: string }).code === 'string'
        ? (payload as { code: string }).code
        : null) as ApiError['code'] | null;
      throw new ApiError(
        (payload && typeof payload === 'object' && typeof (payload as { message?: string }).message === 'string'
          ? (payload as { message: string }).message
          : 'Request failed') as string,
        code ?? statusToCode(res.status),
        { status: res.status, details: payload }
      );
    }
    return (await res.json()) as T;
  };

  return {
    mode: 'http',
    applyToOpportunity: async (_snapshot, _currentUser, req) =>
      restPost<ApplyToOpportunityResult>(`/opportunities/${req.opportunityId}/apply`, { method: req.method, form: req.form, force: req.force }),
    cancelApplication: async (_snapshot, _currentUser, req) =>
      restPost<CancelApplicationResult>(`/applications/${req.applicationId}/cancel`, {}),
    updateApplicationStatus: async (_snapshot, req) =>
      restPatch<UpdateApplicationStatusResult>(`/applications/${req.applicationId}/status`, { status: req.status }),
    createOpportunity: async (_snapshot, _currentUser, req) => {
      const body = {
        title: req.title,
        organizationId: req.organizationId ?? '',
        organizationName: (req as { organizationName?: string }).organizationName,
        location: req.location,
        date: req.date,
        type: req.type,
        description: req.description,
        imageUrl: req.imageUrl,
        category: req.category,
        spotsTotal: req.spotsTotal,
        tags: req.tags,
        isDraft: req.isDraft,
        formSchema: req.formSchema,
      };
      const created = await restPost<unknown>('/opportunities', body);
      return normalizeOpportunityResult(created);
    },
    updateOpportunity: async (_snapshot, _currentUser, req) => {
      const updated = await restPatch<unknown>(`/opportunities/${req.id}`, req.patch);
      return normalizeOpportunityResult(updated);
    },
    sendMessage: async (_snapshot, req) =>
      restPost<SendMessageResult>(`/conversations/${req.conversationId}/messages`, { text: req.text, attachments: req.attachments }),
    listMessages: async (_snapshot, _currentUser, req) => {
      const params: Record<string, string | number | undefined | null> = {
        limit: req.page?.limit ?? undefined,
        cursor: req.page?.cursor ?? undefined,
      };
      const data = await restGet<{ items: ListMessagesResult['items']; nextCursor?: string | null }>(`/conversations/${req.conversationId}/messages`, params);
      return { items: data.items, nextCursor: data.nextCursor ?? null };
    },
    markConversationRead: async (_snapshot, _currentUser, conversationId) =>
      restPatch<MarkConversationReadResult>(`/conversations/${conversationId}/read`, {}),
    ensureConversationForApplication: async (_snapshot, _currentUser, req) =>
      restPost<EnsureConversationForApplicationResult>(`/applications/${req.applicationId}/conversation`, {}),
    updateMe: async (_snapshot, _currentUser, patch) =>
      restPatch<UpdateMeResult>('/users/me', patch),
    requestPasswordReset: async (req) => authFetch<RequestPasswordResetResult>('/auth/request-password-reset', { email: req.email }),
    resetPassword: async (req) => authFetch<ResetPasswordResult>('/auth/reset-password', { token: req.token, newPassword: req.newPassword }),
    login: async (req) => {
      let res: LoginResult;
      try {
        res = await authFetch<LoginResult>('/auth/login', req);
      } catch (e) {
        if (e instanceof ApiError) throw e;
        throw new ApiError('Network error', 'NETWORK', { details: e });
      }
      if (!res?.user) throw new ApiError('Invalid login response (no user)', 'UNKNOWN', { details: res });
      clearAuthToken();
      return { ...res, user: mapBackendUser(res.user) };
    },
    register: async (req) => {
      const res = await authFetch<RegisterResult>('/auth/register', req);
      if (!res?.user) throw new ApiError('Invalid register response (no user)', 'UNKNOWN', { details: res });
      clearAuthToken();
      return { ...res, user: mapBackendUser(res.user) };
    },
    submitOrgVerification: async (_snapshot, _currentUser, req) =>
      restPost<SubmitOrgVerificationResult>('/org-verification', req),
    setOrgVerificationStatus: async (_snapshot, _currentUser, req) =>
      restPatch<SetOrgVerificationStatusResult>(`/org-verification/${req.id}/status`, { status: req.status, reviewerNote: req.reviewerNote }),
    setModerationStatus: async (_snapshot, _currentUser, req) =>
      restPatch<SetModerationStatusResult>(`/moderation/reports/${req.id}`, { status: req.status, note: req.note }),
    assignModerationReport: async (_snapshot, _currentUser, req) =>
      restPatch<AssignModerationReportResult>(`/moderation/reports/${req.id}/assign`, { assignedToUserId: req.assignedToUserId ?? null }),
    createModerationReport: async (_snapshot, _currentUser, req) =>
      restPost<CreateModerationReportResult>('/moderation/reports', req),
    listModerationReports: async (_snapshot, currentUser, req) => {
      const params: Record<string, string | number | undefined | null> = {
        status: req.status,
        targetType: req.targetType,
        assignedToUserId: req.assignedToUserId ?? undefined,
        limit: req.page?.limit ?? undefined,
        cursor: req.page?.cursor ?? undefined,
      };
      const path = currentUser?.role === 'ADMIN' || currentUser?.role === 'MODERATOR'
        ? '/moderation/reports'
        : '/moderation/my-reports';
      const data = await restGet<{ items: ListModerationReportsResult['items']; nextCursor?: string | null }>(path, params);
      return { items: data.items, nextCursor: data.nextCursor ?? null };
    },
    addHourEntry: async (_snapshot, _currentUser, req) =>
      restPost<AddHourEntryResult>('/hours', {
        opportunityId: req.opportunityId,
        date: req.date,
        hours: req.hours,
        note: req.note,
      }),
    setHourEntryStatus: async (_snapshot, _currentUser, req) =>
      restPatch<SetHourEntryStatusResult>(`/hours/${req.id}/status`, { status: req.status, reviewerNote: req.reviewerNote }),
    generateCertificate: async (_snapshot, _currentUser, req) =>
      restPost<GenerateCertificateResult>('/certificates/generate', { periodLabel: req.periodLabel }),
    setUserRole: async (_snapshot, _currentUser, req) =>
      restPatch<SetUserRoleResult>(`/admin/users/${req.userId}/role`, { role: req.role }),
    setUserStatus: async (_snapshot, _currentUser, req) =>
      restPatch<SetUserStatusResult>(`/admin/users/${req.userId}/status`, { status: req.status }),
    setOpportunityVisibility: async (_snapshot, _currentUser, req) =>
      restPatch<SetOpportunityVisibilityResult>(`/admin/opportunities/${req.opportunityId}/visibility`, { hidden: req.hidden, reason: req.reason }),
    updatePlatformSettings: async (_snapshot, _currentUser, req) =>
      restPatch<UpdatePlatformSettingsResult>('/admin/settings', req.settings),
    createOrgInvite: async (_snapshot, _currentUser, req) =>
      restPost<CreateOrgInviteResult>(`/organizations/${req.organizationId}/invites`, { email: req.email, role: req.role }),
    revokeOrgInvite: async (_snapshot, _currentUser, req) =>
      restPost<RevokeOrgInviteResult>(`/organizations/invites/${req.inviteId}/revoke`, {}),
    acceptOrgInvite: async (_snapshot, _currentUser, req) =>
      restPost<AcceptOrgInviteResult>('/organizations/invites/accept', { token: req.token }),
    updateOrgConversationMeta: async (_snapshot, _currentUser, req) =>
      restPatch<UpdateOrgConversationMetaResult>(`/organizations/${req.organizationId}/conversations/${req.conversationId}/meta`, req.patch),
    getOpportunity: async (_snapshot, _currentUser, id) =>
      restGet<Opportunity>(`/opportunities/${id}`),
    listOpportunities: async (_snapshot, _currentUser, req) => {
      const params: Record<string, string | number | undefined | null> = {
        q: req.q,
        category: req.category,
        type: req.type,
        organizerId: req.organizerId,
        limit: req.page?.limit,
        cursor: req.page?.cursor ?? undefined,
        bboxNorth: req.bboxNorth,
        bboxSouth: req.bboxSouth,
        bboxEast: req.bboxEast,
        bboxWest: req.bboxWest,
      };
      return restGet<ListOpportunitiesResult>('/opportunities', params);
    },
    listRecommendations: async (_snapshot, _currentUser, req) =>
      restGet<ListRecommendationsResult>('/recommendations', { limit: req.limit }),
    createReview: async (_snapshot, _currentUser, req) =>
      restPost<CreateReviewResult>('/reviews', { opportunityId: req.opportunityId, rating: req.rating, text: req.text }),
    getOpportunitySentiment: async (_snapshot, _currentUser, opportunityId) =>
      restGet<OpportunitySentiment>(`/reviews/opportunity/${opportunityId}/sentiment`),
    listApplications: async (_snapshot, _currentUser, req) => {
      const params: Record<string, string | number | undefined | null> = {
        volunteerId: req.volunteerId,
        organizerId: req.organizerId,
        opportunityId: req.opportunityId,
        status: req.status,
        limit: req.page?.limit,
        cursor: req.page?.cursor ?? undefined,
      };
      const data = await restGet<{ items: ListApplicationsResult['items']; nextCursor?: string | null }>('/applications', params);
      return { items: data.items, nextCursor: data.nextCursor ?? null };
    },
    listConversations: async (_snapshot, _currentUser, req) => {
      const params: Record<string, string | number | undefined | null> = {
        volunteerId: req.volunteerId,
        organizerId: req.organizerId,
        opportunityId: req.opportunityId,
        limit: req.page?.limit,
        cursor: req.page?.cursor ?? undefined,
      };
      const data = await restGet<{ items: ListConversationsResult['items']; nextCursor?: string | null }>('/conversations', params);
      return { items: data.items, nextCursor: data.nextCursor ?? null };
    },
    listAuditEvents: async (_snapshot, _currentUser, req) => {
      const params: Record<string, string | number | undefined | null> = {
        actorId: req.actorId,
        targetType: req.targetType,
        targetId: req.targetId,
        limit: req.page?.limit,
        cursor: req.page?.cursor ?? undefined,
      };
      const data = await restGet<{ items: ListAuditEventsResult['items']; nextCursor?: string | null }>('/admin/audit', params);
      return { items: data.items, nextCursor: data.nextCursor ?? null };
    },
    trackEvent: async (_snapshot, _currentUser, req) =>
      restPost<TrackEventResult>('/events/track', { name: req.name, occurredAt: req.occurredAt, props: req.props }),
    listProductEvents: async (_snapshot, _currentUser, req) => {
      const params: Record<string, string | number | undefined | null> = {
        name: req.name,
        actorId: req.actorId,
        limit: req.page?.limit,
        cursor: req.page?.cursor ?? undefined,
      };
      const data = await restGet<{ items: ListProductEventsResult['items']; nextCursor?: string | null }>('/admin/analytics/events', params);
      return { items: data.items, nextCursor: data.nextCursor ?? null };
    },
    getAbComparison: async (volunteerId) =>
      restGet<GetAbComparisonResult>('/analytics/ab-comparison', volunteerId ? { volunteerId } : undefined),
    getMyBadges: async () => restGet<GetMyBadgesResult>('/badges/my'),
    getUser: async (userId) => mapBackendUser(await restGet<User>(`/users/${userId}`)),
    getUserBadges: async (userId) => restGet<GetUserBadgesResult>(`/badges/user/${userId}`),
    markBadgesSeen: async () => restPost<{ ok: boolean }>('/badges/mark-seen', {}),
    getNewBadgeCount: async () => restGet<GetNewBadgeCountResult>('/badges/new-count'),
    listNotifications: async () => restGet<ListNotificationsResult>('/notifications', { limit: 50 }),
    markNotificationRead: async (id) => restPatch<Notification>(`/notifications/${id}/read`, {}),
    markAllNotificationsRead: async () => restPatch<MarkAllNotificationsReadResult>('/notifications/read-all', {}),
    getJourneyHeatmap: async (userId) =>
      restGet<JourneyHeatmapResult>(`/journey/${userId}/heatmap`),
    getJourneyStats: async (userId) =>
      restGet<JourneyStats>(`/journey/${userId}/stats`),
    getJourneyTimeline: async (userId, limit, offset) =>
      restGet<JourneyTimelineResult>(`/journey/${userId}/timeline`, { limit, offset }),
    getJourneyCategories: async (userId) =>
      restGet<JourneyCategoriesResult>(`/journey/${userId}/categories`),
    getActivityForecast: async () =>
      restGet<ActivityForecast>('/predictions/my-activity'),
    getSkillGraph: async (userId) =>
      userId
        ? restGet<SkillGraphResponse>(`/skills/${userId}/graph`)
        : restGet<SkillGraphResponse>('/skills/my-graph'),
  };
}

// ─── Calendar API ─────────────────────────────────────────────────────────────

export interface CalendarDay {
  date: string;
  opportunities: {
    id: string;
    title: string;
    organization: string;
    location: string | null;
    date: string;
    status: string;
  }[];
}

export interface ConflictResult {
  hasConflict: boolean;
  conflictingOpportunity: {
    id: string;
    title: string;
    date: string;
    location: string | null;
  } | null;
}

export const calendarApi = {
  getMyCalendar: (month: number, year: number): Promise<CalendarDay[]> => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/calendar/my?month=${month}&year=${year}`, {
      credentials: 'include',
    }).then((r) => r.json());
  },
  exportICS: (): void => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    window.open(`${baseUrl}/calendar/export.ics`, '_blank');
  },
  downloadICS: async (): Promise<void> => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    const res = await fetch(`${baseUrl}/calendar/export.ics`, {
      credentials: 'include',
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'dobro-calendar.ics';
    a.click();
    URL.revokeObjectURL(a.href);
  },
  checkConflict: (opportunityId: string): Promise<ConflictResult> => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/calendar/check-conflict?opportunityId=${encodeURIComponent(opportunityId)}`, {
      credentials: 'include',
    }).then((r) => r.json());
  },
};

// ─── DNA API ──────────────────────────────────────────────────────────────────

export const dnaApi = {
  getTest: () => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/dna/test`, {
      credentials: 'include',
    }).then((r) => r.json());
  },
  submit: (answers: Record<string, string>) => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/dna/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ answers }),
    }).then((r) => r.json());
  },
  getMyProfile: () => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/dna/my-profile`, {
      credentials: 'include',
    }).then((r) => r.json());
  },
  getProfile: (userId: string) => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/dna/profile/${userId}`, {
      credentials: 'include',
    }).then((r) => r.json());
  },
};

// ─── Crisis API ───────────────────────────────────────────────────────────────

export const crisisApi = {
  getAll: () => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/crisis`, {
      credentials: 'include',
    }).then((r) => r.json());
  },
  getNearby: (lat: number, lng: number) => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/crisis/nearby?lat=${lat}&lng=${lng}`, {
      credentials: 'include',
    }).then((r) => r.json());
  },
  getById: (id: string) => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/crisis/${id}`, {
      credentials: 'include',
    }).then((r) => r.json());
  },
  respond: (id: string, accept: boolean) => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/crisis/${id}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ accept }),
    }).then((r) => r.json());
  },
  create: (dto: Record<string, unknown>) => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/crisis`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(dto),
    }).then((r) => r.json());
  },
};

// ─── Mission API ──────────────────────────────────────────────────────────────

export const missionApi = {
  getById: (id: string) => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/mission/${id}`, {
      credentials: 'include',
    }).then((r) => r.json());
  },
  updateTask: (missionId: string, taskId: string, status: string) => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/mission/${missionId}/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ status }),
    }).then((r) => r.json());
  },
  generateDebrief: (id: string) => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/mission/${id}/debrief`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({}),
    }).then((r) => r.json());
  },
};

// ─── Groups API ───────────────────────────────────────────────────────────────

export interface GroupMemberInfo {
  id: string;
  name: string;
  avatar: string | null;
  role: string;
}

export interface VolunteerGroupInfo {
  id: string;
  name: string;
  description: string | null;
  isPublic: boolean;
  inviteCode: string;
  myRole: string;
  leader: { id: string; name: string };
  memberCount: number;
  members: GroupMemberInfo[];
  createdAt: string;
}

export const groupsApi = {
  getMyGroups: (): Promise<VolunteerGroupInfo[]> => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/groups/mine`, {
      credentials: 'include',
    }).then((r) => r.json());
  },
  getGroupById: (id: string): Promise<VolunteerGroupInfo> => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/groups/${id}`, {
      credentials: 'include',
    }).then((r) => r.json());
  },
  createGroup: (dto: { name: string; description?: string; isPublic?: boolean }): Promise<{ id: string; inviteCode: string }> => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/groups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(dto),
    }).then((r) => r.json());
  },
  joinByInviteCode: (code: string): Promise<{ groupId: string; groupName: string }> => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/groups/join/${encodeURIComponent(code)}`, {
      credentials: 'include',
    }).then((r) => r.json());
  },
  applyAsGroup: (groupId: string, opportunityId: string): Promise<{ id: string; status: string }> => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/groups/${groupId}/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ opportunityId }),
    }).then((r) => r.json());
  },
  leaveGroup: (groupId: string): Promise<{ ok: boolean }> => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/groups/${groupId}/leave`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({}),
    }).then((r) => r.json());
  },
  getInviteLink: (groupId: string): Promise<{ inviteCode: string }> => {
    const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
    return fetch(`${baseUrl}/groups/${groupId}/invite-link`, {
      credentials: 'include',
    }).then((r) => r.json());
  },
};

let cached: ApiClient | null = null;

export function getApiClient(): ApiClient {
  if (cached) return cached;
  const mode = (import.meta.env.VITE_API_MODE ?? 'mock') as ApiMode;
  cached = mode === 'http' ? createHttpClient() : createMockClient();
  return cached;
}
