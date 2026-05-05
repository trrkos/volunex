import type {
  AuditEvent,
  PlatformSettings,
  ProductEvent,
  User,
  UserRole,
  UserStatus,
  Application,
  Opportunity,
  ApplicationStatus,
  Conversation,
  Message,
  Attachment,
  OrgVerificationRequest,
  OrgVerificationStatus,
  ModerationReport,
  ModerationReportStatus,
  ModerationSettings,
  HourEntry,
  HourEntryStatus,
  Certificate,
  OrgInvite,
  OrgMember,
  OrgMemberRole,
  OrgConversationAssignment,
  OrgConversationPriority,
  OrgConversationMeta,
  Notification,
  Review,
  ApplicationFormPayload,
  OrgQuickReply,
} from '../types';
import type { ApiError } from '../api';
import type {
  ListConversationsRequest,
  ListConversationsResult,
  ListMessagesRequest,
  ListMessagesResult,
  ListApplicationsRequest,
  ListApplicationsResult,
  ListOpportunitiesRequest,
  ListOpportunitiesResult,
  ListRecommendationsRequest,
  ListRecommendationsResult,
  CreateReviewRequest,
  CreateReviewResult,
  OpportunitySentiment,
  ListModerationReportsRequest,
  ListModerationReportsResult,
  CreateModerationReportRequest,
} from '../api/contracts';

export interface RealtimeSystemHealth {
  dbResponseMs: number;
  mlServiceUp: boolean;
  redisConnected: boolean;
}

export interface RealtimeMetric {
  timestamp: string | number;
  activeUsers: number;
  onlineOrganizers: number;
  newRegistrationsLastHour: number;
  newApplicationsLastHour: number;
  pendingModeration: number;
  activeConversations: number;
  systemHealth?: RealtimeSystemHealth | null;
}

export interface RealtimeActivity {
  timestamp: string | number;
  actorAvatar?: string | null;
  actorName?: string | null;
  type: string;
  targetName?: string | null;
}

export interface AppState {
  currentUser: User | null;
  isLoading: boolean;
  authError: string | null;
  locale: string;

  /** PWA / offline UX */
  isOnline: boolean;
  cachedOpportunitiesCount: number;
  setOnlineStatus: (online: boolean) => void;
  setCachedCount: (n: number) => void;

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
  notificationsLoading: boolean;
  notificationsError: string | null;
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
  loadOpportunity: (id: string) => Promise<{ ok: true; opportunity: Opportunity } | { ok: false; error: ApiError }>;
  listOpportunities: (req: ListOpportunitiesRequest) => Promise<{ ok: true; page: ListOpportunitiesResult } | { ok: false; error: ApiError }>;
  loadOrganizerOpportunities: () => Promise<void>;
  loadOrgMembers: () => Promise<void>;
  listRecommendations: (req: ListRecommendationsRequest) => Promise<{ ok: true; result: ListRecommendationsResult } | { ok: false; error: ApiError }>;
  createReview: (req: CreateReviewRequest) => Promise<{ ok: true; result: CreateReviewResult } | { ok: false; error: ApiError }>;
  loadOpportunitySentiment: (opportunityId: string) => Promise<{ ok: true; sentiment: OpportunitySentiment } | { ok: false; error: ApiError }>;
  listConversations: (req: ListConversationsRequest) => Promise<{ ok: true; page: ListConversationsResult } | { ok: false; error: ApiError }>;
  listMessages: (req: ListMessagesRequest) => Promise<{ ok: true; page: ListMessagesResult } | { ok: false; error: ApiError }>;
  listModerationReports: (req?: ListModerationReportsRequest) => Promise<{ ok: true; page: ListModerationReportsResult } | { ok: false; error: ApiError }>;
  createOpportunity: (opp: Omit<Opportunity, 'id' | 'spotsFilled'> & { organizationId?: string }) => Promise<{ ok: true; opportunity: Opportunity } | { ok: false; error: ApiError }>;
  updateOpportunity: (
    id: string,
    patch: Partial<Omit<Opportunity, 'id' | 'organizerId' | 'organization' | 'spotsFilled'>>
  ) => Promise<{ ok: true; opportunity: Opportunity } | { ok: false; error: ApiError }>;
  applyToOpportunity: (oppId: string, opts?: { force?: boolean }) => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  applyToOpportunityWithForm: (oppId: string, form: ApplicationFormPayload) => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  cancelApplication: (appId: string) => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  loadApplications: (req: ListApplicationsRequest) => Promise<{ ok: true; page: ListApplicationsResult } | { ok: false; error: ApiError }>;
  updateUserSkills: (skills: string[]) => void;
  updateCurrentUser: (patch: Partial<User>) => void;
  saveCurrentUser: (patch: Partial<User>) => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  ensureConversationForApplication: (app: Application) => Promise<{ ok: true; conversation: Conversation } | { ok: false; error: ApiError }>;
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
  assignModerationReport: (reportId: string, assignedToUserId?: string | null) => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  addModerationReport: (report: CreateModerationReportRequest) => Promise<{ ok: true; report: ModerationReport } | { ok: false; error: ApiError }>;
  updateModerationSettings: (settings: Partial<ModerationSettings>) => void;

  // Hours
  addHourEntry: (entry: Omit<HourEntry, 'id' | 'createdAt' | 'updatedAt'>) => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  setHourEntryStatus: (id: string, status: HourEntryStatus, reviewerNote?: string) => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  generateCertificate: (periodLabel: string) => Promise<Certificate | null>;

  // Chat Actions
  sendMessage: (conversationId: string, text: string, senderId: string, attachments?: Attachment[]) => Promise<{ ok: true; message: Message } | { ok: false; error: ApiError }>;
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
  fetchNotifications: () => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  markNotificationRead: (id: string) => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  markAllNotificationsRead: () => Promise<{ ok: true } | { ok: false; error: ApiError }>;
  addNotification: (notification: Notification) => void;
  addReview: (review: Review) => void;

  // Realtime Analytics
  realtimeMetricsHistory: RealtimeMetric[];
  realtimeActivityFeed: RealtimeActivity[];
  addRealtimeMetric: (metric: RealtimeMetric) => void;
  addRealtimeActivity: (activity: RealtimeActivity) => void;
}

export type { OrgQuickReply };
export type { ChatSlice } from './chatSlice';
export type { OrgWorkspaceSlice } from './orgWorkspaceSlice';
