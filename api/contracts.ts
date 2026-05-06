import {
  Application,
  ApplicationFormPayload,
  ApplicationMethod,
  ApplicationStatus,
  Attachment,
  AuditEvent,
  Certificate,
  Conversation,
  HourEntry,
  Message,
  ModerationReport,
  ModerationReportStatus,
  ModerationTargetType,
  Notification,
  OrgInvite,
  OrgMember,
  OrgMemberRole,
  OrgConversationMeta,
  ProductEvent,
  Opportunity,
  OrgVerificationRequest,
  OrgVerificationStatus,
  PlatformSettings,
  User,
  UserRole,
  UserStatus,
} from '../types';

// NOTE:
// Сейчас контракты используют доменные types.ts.
// При подключении реального бэкенда можно ввести отдельные DTO и маппинг, не трогая UI.

export type Id = string;

export type SortDir = 'asc' | 'desc';

export type PageRequest = {
  limit?: number;
  cursor?: string | null;
};

export type PageResult<T> = {
  items: T[];
  nextCursor?: string | null;
  total?: number; // optional (depends on backend)
};

export type ListNotificationsResult = PageResult<Notification>;
export type MarkAllNotificationsReadResult = { ok: boolean };

export type ApplyToOpportunityRequest = {
  opportunityId: Id;
  method: ApplicationMethod;
  form?: ApplicationFormPayload;
  force?: boolean;
};

export type ApplyToOpportunityResult = {
  application: Application;
  conversation: Conversation;
};

export type SendMessageRequest = {
  conversationId: Id;
  senderId: Id;
  text: string;
  attachments?: Attachment[];
};

export type SendMessageResult = {
  message: Message;
};

export type ListMessagesRequest = {
  conversationId: Id;
  page?: PageRequest;
};
export type ListMessagesResult = PageResult<Message>;

export type MarkConversationReadResult = {
  ok: boolean;
};

export type EnsureConversationForApplicationRequest = {
  applicationId: Id;
};

export type EnsureConversationForApplicationResult = {
  conversation: Conversation;
};

export type UpdateApplicationStatusRequest = {
  applicationId: Id;
  status: ApplicationStatus;
};

export type UpdateApplicationStatusResult = {
  application: Application;
  conversation: Conversation;
  systemMessage: Message;
};

export type UpdateMeRequest = Partial<Pick<User, 'name' | 'email' | 'bio' | 'city' | 'phone' | 'skills' | 'locale' | 'settings'>>;

export type UpdateMeResult = {
  user: User;
};

// --- Auth (password reset) ---

export type RequestPasswordResetRequest = { email: string };
export type RequestPasswordResetResult = { sent: boolean };

export type ResetPasswordRequest = { token: string; newPassword: string };
export type ResetPasswordResult = { ok: true };

export type LoginRequest = { email: string; password: string };
export type LoginResult = { user: User; expiresIn: string };

export type RegisterRequest = { name: string; email: string; password: string; role: UserRole };
export type RegisterResult = { user: User; expiresIn: string };

export type CancelApplicationRequest = { applicationId: Id };
export type CancelApplicationResult = { applicationId: Id };

// --- Lists (backend-ready) ---

export type ListOpportunitiesRequest = {
  q?: string;
  category?: string;
  type?: Opportunity['type'];
  organizerId?: Id;
  page?: PageRequest;
  bboxNorth?: number;
  bboxSouth?: number;
  bboxEast?: number;
  bboxWest?: number;
};
export type ListOpportunitiesResult = PageResult<Opportunity>;

export type ListRecommendationsRequest = { limit?: number };
export type ListRecommendationsResult = {
  items: Array<{
    opportunity: Opportunity;
    reason: string;
    mlScore?: number | null;
    mlReasons?: string[];
    mlAlgorithm?: string | null;
    bertScore?: number | null;
    cfScore?: number | null;
    sentimentBoost?: number;
  }>;
};

export type AssistantChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

export type AssistantOpportunityCard = {
  id: Id;
  title: string;
  description?: string;
  category?: string;
  city?: string;
  location?: string;
  date?: string;
  organizationName?: string;
  detailPath?: string;
};

export type AssistantChatRequest = {
  message: string;
  conversationHistory?: AssistantChatMessage[];
};

export type AssistantChatResult = {
  answer: string;
  method: 'rag' | 'rule_based_fallback';
  referencedOpportunityIds: Id[];
  opportunities: AssistantOpportunityCard[];
  contextCount: number;
  reply?: string;
  intent?: string;
  followUpSuggestions?: string[];
};

export type CreateReviewRequest = { opportunityId: Id; rating: number; text?: string };
export type CreateReviewResult = { id: string; opportunityId: string; rating: number; text?: string | null };

export type OpportunitySentiment = {
  overallScore: number | null;
  label: string;
  reviewCount: number;
  positiveRatio: number;
  negativeRatio: number;
  topEmotions: string[];
  sentimentBoost: number;
};

export type ListApplicationsRequest = {
  volunteerId?: Id;
  organizerId?: Id;
  opportunityId?: Id;
  status?: ApplicationStatus;
  page?: PageRequest;
};
export type ListApplicationsResult = PageResult<Application>;

export type ListConversationsRequest = {
  volunteerId?: Id;
  organizerId?: Id;
  opportunityId?: Id;
  page?: PageRequest;
};
export type ListConversationsResult = PageResult<Conversation>;

export type ListAuditEventsRequest = {
  actorId?: Id;
  targetType?: AuditEvent['targetType'];
  targetId?: Id;
  page?: PageRequest;
};
export type ListAuditEventsResult = PageResult<AuditEvent>;

export type ApiSnapshot = {
  users: User[];
  opportunities: Opportunity[];
  applications: Application[];
  conversations: Conversation[];
  orgMembers?: OrgMember[];
  orgInvites?: OrgInvite[];
  orgConversationMetas?: OrgConversationMeta[];
  productEvents?: ProductEvent[];
  orgVerifications?: OrgVerificationRequest[];
  moderationReports?: ModerationReport[];
  hourEntries?: HourEntry[];
  certificates?: Certificate[];
  auditEvents?: AuditEvent[];
  platformSettings?: PlatformSettings;
  notifications?: Notification[];
};

// --- Product analytics events ---

export type TrackEventRequest = {
  name: string;
  occurredAt?: string; // ISO; if omitted, server sets now
  props?: Record<string, unknown>;
};
export type TrackEventResult = { event: ProductEvent };

export type ListProductEventsRequest = {
  name?: string;
  actorId?: Id;
  page?: PageRequest;
};
export type ListProductEventsResult = PageResult<ProductEvent>;

// --- Organizations: invites & members ---

export type CreateOrgInviteRequest = { organizationId: Id; email: string; role: OrgMemberRole };
export type CreateOrgInviteResult = { invite: OrgInvite; auditEvent: AuditEvent };

export type RevokeOrgInviteRequest = { inviteId: Id };
export type RevokeOrgInviteResult = { invite: OrgInvite; auditEvent: AuditEvent };

export type AcceptOrgInviteRequest = { token: string };
export type AcceptOrgInviteResult = { invite: OrgInvite; member: OrgMember; user: User; auditEvent: AuditEvent };

// --- Organizations: conversation meta (CRM) ---

export type UpdateOrgConversationMetaRequest = {
  organizationId: Id;
  conversationId: Id;
  patch: Partial<Pick<OrgConversationMeta, 'state' | 'internalNote'>>;
};
export type UpdateOrgConversationMetaResult = { meta: OrgConversationMeta; auditEvent: AuditEvent };

// --- Org verification ---

export type SubmitOrgVerificationRequest = Omit<OrgVerificationRequest, 'id' | 'status' | 'submittedAt' | 'updatedAt'>;
export type SubmitOrgVerificationResult = { request: OrgVerificationRequest };

export type SetOrgVerificationStatusRequest = { id: Id; status: OrgVerificationStatus; reviewerNote?: string };
export type SetOrgVerificationStatusResult = { request: OrgVerificationRequest };

// --- Moderation ---

export type SetModerationStatusRequest = { id: Id; status: ModerationReportStatus; note?: string };
export type SetModerationStatusResult = { report: ModerationReport };
export type AssignModerationReportRequest = { id: Id; assignedToUserId?: Id | null };
export type AssignModerationReportResult = { report: ModerationReport };
export type CreateModerationReportRequest = {
  targetType: ModerationTargetType;
  targetId: Id;
  targetLabel?: string;
  reason: string;
  details?: string;
};
export type CreateModerationReportResult = { report: ModerationReport };
export type ListModerationReportsRequest = {
  status?: ModerationReportStatus;
  targetType?: ModerationTargetType;
  assignedToUserId?: Id | null;
  page?: PageRequest;
};
export type ListModerationReportsResult = PageResult<ModerationReport>;

// --- Hours & certificates ---

export type AddHourEntryRequest = Omit<HourEntry, 'id' | 'createdAt' | 'updatedAt'>;
export type AddHourEntryResult = { entry: HourEntry };

export type SetHourEntryStatusRequest = { id: Id; status: HourEntry['status']; reviewerNote?: string };
export type SetHourEntryStatusResult = { entry: HourEntry };

export type GenerateCertificateRequest = { periodLabel: string };
export type GenerateCertificateResult = { certificate: Certificate | null };

// --- Opportunities CRUD (organizer/admin) ---

export type CreateOpportunityRequest = Omit<Opportunity, 'id' | 'spotsFilled'> & { organizationId?: string };
export type CreateOpportunityResult = { opportunity: Opportunity };

export type UpdateOpportunityRequest = { id: Id; patch: Partial<Omit<Opportunity, 'id' | 'organizerId' | 'organization' | 'spotsFilled'>> };
export type UpdateOpportunityResult = { opportunity: Opportunity };

// --- Admin: users & roles ---

export type SetUserRoleRequest = { userId: Id; role: UserRole };
export type SetUserRoleResult = { user: User; auditEvent: AuditEvent };

export type SetUserStatusRequest = { userId: Id; status: UserStatus };
export type SetUserStatusResult = { user: User; auditEvent: AuditEvent };

// --- Admin: opportunities visibility ---

export type SetOpportunityVisibilityRequest = { opportunityId: Id; hidden: boolean; reason?: string };
export type SetOpportunityVisibilityResult = { opportunity: Opportunity; auditEvent: AuditEvent };

// --- Admin: platform settings ---

export type UpdatePlatformSettingsRequest = { settings: PlatformSettings };
export type UpdatePlatformSettingsResult = { settings: PlatformSettings; auditEvent: AuditEvent };

// --- Badges ---

export type BadgeItem = {
  id: string;
  name: string;
  description: string;
  emoji: string;
  color: string;
  category: string;
  earned: boolean;
  earnedAt: string | null;
  isNew: boolean;
};

export type GetMyBadgesResult = BadgeItem[];
export type GetUserBadgesResult = BadgeItem[];
export type GetNewBadgeCountResult = { count: number };

// --- Journey ---

export type JourneyHeatmapDay = { date: string; hours: number; projectTitle?: string };
export type JourneyHeatmapResult = JourneyHeatmapDay[];

export type JourneyStats = {
  totalHours: number;
  totalProjects: number;
  totalCities: number;
  certificatesCount: number;
  co2Saved: number;
  mealsEquivalent: number;
  treesPlanted: number;
};

export type JourneyTimelineEvent = {
  id: string;
  type: 'application' | 'hours' | 'badge' | 'certificate';
  title: string;
  description: string;
  date: string;
  meta?: Record<string, unknown>;
};
export type JourneyTimelineResult = JourneyTimelineEvent[];

export type JourneyCategoryStat = { category: string; hours: number; projects: number };
export type JourneyCategoriesResult = JourneyCategoryStat[];

// --- Activity Predictions ---

export type ActivityPredictionEntry = {
  date: string;
  predictedHours: number;
  confidence: number;
};

export type ActivityForecast = {
  predictions: ActivityPredictionEntry[];
  trend: 'growing' | 'stable' | 'declining';
  peakMonth: string;
  totalPredictedHours: number;
  insights: string[];
};

// --- Skill Graph ---

export type SkillNode = {
  id: string;
  name: string;
  level: number;
  xp: number;
  xpToNext: number;
  projectsDone: number;
  icon: string;
};

export type SkillEdge = {
  from: string;
  to: string;
  strength: number;
};

export type SkillGraphResponse = {
  nodes: SkillNode[];
  edges: SkillEdge[];
  totalSkills: number;
  dominantSkill: string;
};

// --- Analytics: A/B comparison ---

export type GetAbComparisonResult = {
  volunteer: { id: string; name: string; city: string | null; categories: string[]; skills: string[] };
  ruleResults: Array<{ opportunityId: string; title: string; score: number | null; reasons: string[]; algorithm: string }>;
  mlResults: Array<{ opportunityId: string; title: string; score: number | null; reasons: string[]; algorithm: string }> | null;
  mlAvailable: boolean;
  metrics: {
    avgMlScore: number;
    overlap: number;
    mlExclusive: number;
    ruleExclusive: number;
    mlCoverageScore: number;
    mlDiversity: number;
    ruleDiversity: number;
  };
  totalOpportunities: number;
  generatedAt: string;
};
