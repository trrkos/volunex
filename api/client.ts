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
  RevokeOrgInviteRequest,
  RevokeOrgInviteResult,
  SendMessageRequest,
  SendMessageResult,
  SetModerationStatusRequest,
  SetModerationStatusResult,
  SetOrgVerificationStatusRequest,
  SetOrgVerificationStatusResult,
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
  ListApplicationsRequest,
  ListApplicationsResult,
  ListConversationsRequest,
  ListConversationsResult,
  ListAuditEventsRequest,
  ListAuditEventsResult,
  TrackEventRequest,
  TrackEventResult,
  ListProductEventsRequest,
  ListProductEventsResult,
} from './contracts';
import type { User } from '../types';
import { ApiError } from './errors';
import {
  mockAddHourEntry,
  mockApplyToOpportunity,
  mockCancelApplication,
  mockAcceptOrgInvite,
  mockCreateOrgInvite,
  mockCreateOpportunity,
  mockGenerateCertificate,
  mockRevokeOrgInvite,
  mockSendMessage,
  mockSetModerationStatus,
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
  mockListApplications,
  mockListConversations,
  mockListAuditEvents,
  mockTrackEvent,
  mockListProductEvents,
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
  updateMe: (snapshot: ApiSnapshot, currentUser: User | null, patch: UpdateMeRequest) => Promise<UpdateMeResult>;
  requestPasswordReset: (req: RequestPasswordResetRequest) => Promise<RequestPasswordResetResult>;
  resetPassword: (req: ResetPasswordRequest) => Promise<ResetPasswordResult>;

  login: (req: LoginRequest) => Promise<LoginResult>;
  register: (req: RegisterRequest) => Promise<RegisterResult>;

  submitOrgVerification: (snapshot: ApiSnapshot, currentUser: User | null, req: SubmitOrgVerificationRequest) => Promise<SubmitOrgVerificationResult>;
  setOrgVerificationStatus: (snapshot: ApiSnapshot, currentUser: User | null, req: SetOrgVerificationStatusRequest) => Promise<SetOrgVerificationStatusResult>;

  setModerationStatus: (snapshot: ApiSnapshot, currentUser: User | null, req: SetModerationStatusRequest) => Promise<SetModerationStatusResult>;

  addHourEntry: (snapshot: ApiSnapshot, currentUser: User | null, req: AddHourEntryRequest) => Promise<AddHourEntryResult>;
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
  listOpportunities: (snapshot: ApiSnapshot, currentUser: User | null, req: ListOpportunitiesRequest) => Promise<ListOpportunitiesResult>;
  listRecommendations: (snapshot: ApiSnapshot, currentUser: User | null, req: ListRecommendationsRequest) => Promise<ListRecommendationsResult>;
  listApplications: (snapshot: ApiSnapshot, currentUser: User | null, req: ListApplicationsRequest) => Promise<ListApplicationsResult>;
  listConversations: (snapshot: ApiSnapshot, currentUser: User | null, req: ListConversationsRequest) => Promise<ListConversationsResult>;
  listAuditEvents: (snapshot: ApiSnapshot, currentUser: User | null, req: ListAuditEventsRequest) => Promise<ListAuditEventsResult>;

  trackEvent: (snapshot: ApiSnapshot, currentUser: User | null, req: TrackEventRequest) => Promise<TrackEventResult>;
  listProductEvents: (snapshot: ApiSnapshot, currentUser: User | null, req: ListProductEventsRequest) => Promise<ListProductEventsResult>;
}

// TODO: При переходе на httpOnly cookies для JWT — добавить CSRF-защиту (csurf или double submit cookie).
const AUTH_TOKEN_KEY = 'volunex_access_token';
const REFRESH_TOKEN_KEY = 'volunex_refresh_token';
let authToken: string | null = null;
let onUnauthorizedCb: (() => void) | null = null;

function getStoredToken(): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;
  } catch {
    return null;
  }
}

function setStoredToken(t: string | null): void {
  try {
    if (typeof localStorage !== 'undefined') {
      if (t) localStorage.setItem(AUTH_TOKEN_KEY, t);
      else localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}

function setStoredRefreshToken(t: string | null): void {
  try {
    if (typeof localStorage !== 'undefined') {
      if (t) localStorage.setItem(REFRESH_TOKEN_KEY, t);
      else localStorage.removeItem(REFRESH_TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}

export function getStoredRefreshToken(): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(REFRESH_TOKEN_KEY) : null;
  } catch {
    return null;
  }
}

export function setAuthToken(t: string | null): void {
  authToken = t;
  setStoredToken(t);
}

export function setRefreshToken(t: string | null): void {
  setStoredRefreshToken(t);
}

export function clearAuthToken(): void {
  setAuthToken(null);
  setStoredRefreshToken(null);
}

/** Returns current access token for authenticated API calls (e.g. export download). */
export function getAuthToken(): string | null {
  return authToken !== null ? authToken : getStoredToken();
}

/** Вызывает POST /auth/logout для инвалидации refresh-токена на сервере, затем очищает токены локально. Не бросает ошибку при падении запроса. */
export async function logoutFromServer(): Promise<void> {
  const refreshToken = getStoredRefreshToken();
  const accessToken =
    typeof localStorage !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;
  try {
    if (refreshToken && accessToken) {
      const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
      await fetch(`${baseUrl}/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ refreshToken }),
      });
    }
  } catch (e) {
    console.warn('Logout API call failed:', e);
  }
  clearAuthToken();
}

export function setOnUnauthorized(cb: () => void): void {
  onUnauthorizedCb = cb;
}

/** HTTP only: GET /organizations/my/members. Returns org members and user stubs for the current user's organization. */
export async function fetchMyOrgMembers(): Promise<{ members: import('../types').OrgMember[]; users: User[] }> {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const token = getAuthToken();
  if (!token) return { members: [], users: [] };
  const res = await fetch(`${baseUrl}/organizations/my/members`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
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

function createMockClient(): ApiClient {
  return {
    mode: 'mock',
    applyToOpportunity: async (snapshot, currentUser, req) => mockApplyToOpportunity(snapshot, currentUser, req),
    cancelApplication: async (snapshot, currentUser, req) => mockCancelApplication(snapshot, currentUser, req),
    updateApplicationStatus: async (snapshot, req) => mockUpdateApplicationStatus(snapshot, req),
    createOpportunity: async (snapshot, currentUser, req) => mockCreateOpportunity(snapshot, currentUser, req),
    updateOpportunity: async (snapshot, currentUser, req) => mockUpdateOpportunity(snapshot, currentUser, req),
    sendMessage: async (snapshot, req) => mockSendMessage(snapshot, req),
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
    addHourEntry: async (snapshot, currentUser, req) => mockAddHourEntry(snapshot, currentUser, req),
    generateCertificate: async (snapshot, currentUser, req) => mockGenerateCertificate(snapshot, currentUser, req),
    setUserRole: async (snapshot, currentUser, req) => mockSetUserRole(snapshot, currentUser, req),
    setUserStatus: async (snapshot, currentUser, req) => mockSetUserStatus(snapshot, currentUser, req),
    setOpportunityVisibility: async (snapshot, currentUser, req) => mockSetOpportunityVisibility(snapshot, currentUser, req),
    updatePlatformSettings: async (snapshot, currentUser, req) => mockUpdatePlatformSettings(snapshot, currentUser, req),
    createOrgInvite: async (snapshot, currentUser, req) => mockCreateOrgInvite(snapshot, currentUser, req),
    revokeOrgInvite: async (snapshot, currentUser, req) => mockRevokeOrgInvite(snapshot, currentUser, req),
    acceptOrgInvite: async (snapshot, currentUser, req) => mockAcceptOrgInvite(snapshot, currentUser, req),
    updateOrgConversationMeta: async (snapshot, currentUser, req) => mockUpdateOrgConversationMeta(snapshot, currentUser, req),
    listOpportunities: async (snapshot, currentUser, req) => mockListOpportunities(snapshot, currentUser, req),
    listRecommendations: async (snapshot, currentUser, req) => mockListRecommendations(snapshot, currentUser, req),
    listApplications: async (snapshot, currentUser, req) => mockListApplications(snapshot, currentUser, req),
    listConversations: async (snapshot, currentUser, req) => mockListConversations(snapshot, currentUser, req),
    listAuditEvents: async (snapshot, currentUser, req) => mockListAuditEvents(snapshot, currentUser, req),
    trackEvent: async (snapshot, currentUser, req) => mockTrackEvent(snapshot, currentUser, req),
    listProductEvents: async (snapshot, currentUser, req) => mockListProductEvents(snapshot, currentUser, req),
  };
}

function mapBackendUser(u: { avatar?: string | null; [key: string]: unknown }): User {
  const user = u as User & { avatar?: string | null };
  return { ...user, avatar: user.avatar ?? '' };
}

function createHttpClient(): ApiClient {
  if (authToken === null) authToken = getStoredToken();
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const apiPrefix = '/api';

  const statusToCode = (status: number): ApiError['code'] => {
    if (status === 400) return 'VALIDATION';
    if (status === 401) return 'UNAUTHORIZED';
    if (status === 403) return 'FORBIDDEN';
    if (status === 404) return 'NOT_FOUND';
    if (status === 409) return 'CONFLICT';
    return 'UNKNOWN';
  };

  const rpc = async <T>(name: string, body: unknown, currentUser: User | null): Promise<T> => {
    try {
      const headers: Record<string, string> = {
        'content-type': 'application/json',
      };
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      const res = await fetch(`${baseUrl}${apiPrefix}/${name}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body ?? {}),
      });

      if (res.status === 401) {
        onUnauthorizedCb?.();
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
    } catch (e) {
      if (e instanceof ApiError) throw e;
      throw new ApiError('Network error', 'NETWORK', { details: e });
    }
  };

  const authFetch = async <T>(path: string, body: unknown): Promise<T> => {
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    });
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
    applyToOpportunity: async (_snapshot, currentUser, req) => rpc<ApplyToOpportunityResult>('applyToOpportunity', req, currentUser),
    cancelApplication: async (_snapshot, currentUser, req) => rpc<CancelApplicationResult>('cancelApplication', req, currentUser),
    updateApplicationStatus: async (_snapshot, req) => rpc<UpdateApplicationStatusResult>('updateApplicationStatus', req, null),
    createOpportunity: async (_snapshot, currentUser, req) => rpc<CreateOpportunityResult>('createOpportunity', req, currentUser),
    updateOpportunity: async (_snapshot, currentUser, req) => rpc<UpdateOpportunityResult>('updateOpportunity', req, currentUser),
    sendMessage: async (_snapshot, req) => rpc<SendMessageResult>('sendMessage', req, null),
    updateMe: async (_snapshot, currentUser, patch) => rpc<UpdateMeResult>('updateMe', patch, currentUser),
    requestPasswordReset: async (req) => authFetch<RequestPasswordResetResult>('/auth/request-password-reset', { email: req.email }),
    resetPassword: async (req) => authFetch<ResetPasswordResult>('/auth/reset-password', { token: req.token, newPassword: req.newPassword }),
    login: async (req) => {
      const res = await authFetch<LoginResult>('/auth/login', req);
      if (!res?.user) throw new ApiError('Invalid login response (no user)', 'UNKNOWN', { details: res });
      setAuthToken(res.accessToken);
      setRefreshToken(res.refreshToken ?? null);
      return { ...res, user: mapBackendUser(res.user) };
    },
    register: async (req) => {
      const res = await authFetch<RegisterResult>('/auth/register', req);
      if (!res?.user) throw new ApiError('Invalid register response (no user)', 'UNKNOWN', { details: res });
      setAuthToken(res.accessToken);
      setRefreshToken(res.refreshToken ?? null);
      return { ...res, user: mapBackendUser(res.user) };
    },
    submitOrgVerification: async (_snapshot, currentUser, req) => rpc<SubmitOrgVerificationResult>('submitOrgVerification', req, currentUser),
    setOrgVerificationStatus: async (_snapshot, currentUser, req) => rpc<SetOrgVerificationStatusResult>('setOrgVerificationStatus', req, currentUser),
    setModerationStatus: async (_snapshot, currentUser, req) => rpc<SetModerationStatusResult>('setModerationStatus', req, currentUser),
    addHourEntry: async (_snapshot, currentUser, req) => rpc<AddHourEntryResult>('addHourEntry', req, currentUser),
    generateCertificate: async (_snapshot, currentUser, req) => rpc<GenerateCertificateResult>('generateCertificate', req, currentUser),
    setUserRole: async (_snapshot, currentUser, req) => rpc<SetUserRoleResult>('setUserRole', req, currentUser),
    setUserStatus: async (_snapshot, currentUser, req) => rpc<SetUserStatusResult>('setUserStatus', req, currentUser),
    setOpportunityVisibility: async (_snapshot, currentUser, req) => rpc<SetOpportunityVisibilityResult>('setOpportunityVisibility', req, currentUser),
    updatePlatformSettings: async (_snapshot, currentUser, req) => rpc<UpdatePlatformSettingsResult>('updatePlatformSettings', req, currentUser),
    createOrgInvite: async (_snapshot, currentUser, req) => rpc<CreateOrgInviteResult>('createOrgInvite', req, currentUser),
    revokeOrgInvite: async (_snapshot, currentUser, req) => rpc<RevokeOrgInviteResult>('revokeOrgInvite', req, currentUser),
    acceptOrgInvite: async (_snapshot, currentUser, req) => rpc<AcceptOrgInviteResult>('acceptOrgInvite', req, currentUser),
    updateOrgConversationMeta: async (_snapshot, currentUser, req) => rpc<UpdateOrgConversationMetaResult>('updateOrgConversationMeta', req, currentUser),
    listOpportunities: async (_snapshot, currentUser, req) => rpc<ListOpportunitiesResult>('listOpportunities', req, currentUser),
    listRecommendations: async (_snapshot, currentUser, req) => rpc<ListRecommendationsResult>('listRecommendations', req, currentUser),
    listApplications: async (_snapshot, currentUser, req) => rpc<ListApplicationsResult>('listApplications', req, currentUser),
    listConversations: async (_snapshot, currentUser, req) => rpc<ListConversationsResult>('listConversations', req, currentUser),
    listAuditEvents: async (_snapshot, currentUser, req) => rpc<ListAuditEventsResult>('listAuditEvents', req, currentUser),
    trackEvent: async (_snapshot, currentUser, req) => rpc<TrackEventResult>('trackEvent', req, currentUser),
    listProductEvents: async (_snapshot, currentUser, req) => rpc<ListProductEventsResult>('listProductEvents', req, currentUser),
  };
}

let cached: ApiClient | null = null;

export function getApiClient(): ApiClient {
  if (cached) return cached;
  const mode = (import.meta.env.VITE_API_MODE ?? 'mock') as ApiMode;
  cached = mode === 'http' ? createHttpClient() : createMockClient();
  return cached;
}

