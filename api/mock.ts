/* eslint-disable @typescript-eslint/no-explicit-any -- mock types; see LINT-WARNINGS.md */
import i18n from '../i18n';
import { normalizeLocale } from '../i18n';
import { ApiError } from './errors';
import {
  AddHourEntryRequest,
  AddHourEntryResult,
  ApiSnapshot,
  ApplyToOpportunityRequest,
  ApplyToOpportunityResult,
  CancelApplicationRequest,
  CancelApplicationResult,
  CreateOpportunityRequest,
  CreateOpportunityResult,
  CreateOrgInviteRequest,
  CreateOrgInviteResult,
  RevokeOrgInviteRequest,
  RevokeOrgInviteResult,
  AcceptOrgInviteRequest,
  AcceptOrgInviteResult,
  GenerateCertificateRequest,
  GenerateCertificateResult,
  SendMessageRequest,
  SendMessageResult,
  ListMessagesRequest,
  ListMessagesResult,
  MarkConversationReadResult,
  EnsureConversationForApplicationRequest,
  EnsureConversationForApplicationResult,
  SetHourEntryStatusRequest,
  SetHourEntryStatusResult,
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
  SetUserRoleRequest,
  SetUserRoleResult,
  SetUserStatusRequest,
  SetUserStatusResult,
  SetOpportunityVisibilityRequest,
  SetOpportunityVisibilityResult,
  UpdateOpportunityRequest,
  UpdateOpportunityResult,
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
  UpdateOrgConversationMetaRequest,
  UpdateOrgConversationMetaResult,
  ListOpportunitiesRequest,
  ListOpportunitiesResult,
  ListRecommendationsRequest,
  ListRecommendationsResult,
  CreateReviewRequest,
  CreateReviewResult,
  OpportunitySentiment,
  ListApplicationsRequest,
  ListApplicationsResult,
  ListConversationsRequest,
  ListConversationsResult,
  ListAuditEventsRequest,
  ListAuditEventsResult,
  PageRequest,
  PageResult,
  TrackEventRequest,
  TrackEventResult,
  ListProductEventsRequest,
  ListProductEventsResult,
  GetAbComparisonResult,
  GetMyBadgesResult,
  GetUserBadgesResult,
  GetNewBadgeCountResult,
  BadgeItem,
} from './contracts';
import {
  Application,
  ApplicationMethod,
  ApplicationStatus,
  Attachment,
  Certificate,
  Conversation,
  HourEntry,
  HourEntryStatus,
  Message,
  ModerationReport,
  ModerationReportHistoryEntry,
  ModerationReportStatus,
  AuditEvent,
  OrgVerificationRequest,
  OrgVerificationStatus,
  OrgInvite,
  OrgInviteStatus,
  OrgMember,
  OrgMemberRole,
  OrgConversationMeta,
  OrgConversationState,
  Opportunity,
  PlatformSettings,
  ProductEvent,
  User,
  UserRole,
  UserStatus
} from '../types';

const nowIso = () => new Date().toISOString();

const formatAppliedDate = (locale: string) =>
  new Date().toLocaleDateString(locale || 'ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });

const timeHHMM = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const systemNow = () => i18n.t('messages.system.now');

function createAuditEvent(input: Omit<AuditEvent, 'id' | 'createdAt'>): AuditEvent {
  return {
    id: `aud_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    createdAt: nowIso(),
    ...input,
  };
}

function createSystemMessage(text: string): Message {
  return {
    id: `sys_${Date.now()}`,
    senderId: 'system',
    text,
    timestamp: systemNow(),
    isSystem: true,
  };
}

// --- Auth (password reset) ---

export function mockRequestPasswordReset(req: RequestPasswordResetRequest): RequestPasswordResetResult {
  const email = (req.email ?? '').trim().toLowerCase();
  if (!email || !email.includes('@')) throw new ApiError('Validation', 'VALIDATION', { status: 400 });
  return { sent: true };
}

export function mockResetPassword(req: ResetPasswordRequest): ResetPasswordResult {
  const token = (req.token ?? '').trim();
  const password = (req.newPassword ?? '').trim();
  if (!token) throw new ApiError('Validation', 'VALIDATION', { status: 400 });
  if (password.length < 6) throw new ApiError('Validation', 'VALIDATION', { status: 400 });
  return { ok: true };
}

function createConversationForApplication(snapshot: ApiSnapshot, app: Application): Conversation {
  const opp = snapshot.opportunities.find(o => o.id === app.opportunityId);
  if (!opp) throw new ApiError('Opportunity not found', 'NOT_FOUND');

  const organizerId = opp.organizerId ?? `org_${opp.id}`;
  const organizerName = opp.organization;
  const organizerAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(opp.organization)}&background=random`;

  const volunteer = snapshot.users.find(u => u.id === app.volunteerId);
  const volunteerName =
    app.volunteerName ??
    volunteer?.name ??
    (volunteer?.role === UserRole.VOLUNTEER ? volunteer.name : 'Volunteer');
  const volunteerAvatar =
    volunteer?.avatar ?? `https://ui-avatars.com/api/?name=${encodeURIComponent(volunteerName)}&background=random`;

  return {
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
    messages: [createSystemMessage(i18n.t('messages.system.applied'))],
  };
}

function normalizeLimit(page?: PageRequest): number {
  const raw = page?.limit ?? 30;
  if (!Number.isFinite(raw)) return 30;
  return Math.max(1, Math.min(100, Math.floor(raw)));
}

function applyCursorPage<T>(items: T[], page?: PageRequest): PageResult<T> {
  const limit = normalizeLimit(page);
  // Demo cursor: numeric index (string). Backend will replace with opaque cursor.
  const start = page?.cursor ? Math.max(0, parseInt(String(page.cursor), 10) || 0) : 0;
  const sliced = items.slice(start, start + limit);
  const nextCursor = start + limit < items.length ? String(start + limit) : null;
  return { items: sliced, nextCursor, total: items.length };
}

// --- Lists (backend-ready) ---

export function mockListOpportunities(_snapshot: ApiSnapshot, _currentUser: User | null, req: ListOpportunitiesRequest): ListOpportunitiesResult {
  const q = (req.q ?? '').trim().toLowerCase();
  const cat = (req.category ?? '').trim().toLowerCase();
  const type = req.type ?? null;
  const orgId = (req.organizerId ?? '').trim();

  const filtered = _snapshot.opportunities.filter((o) => {
    if (!orgId && o.isDraft) return false;
    if (orgId && o.organizerId !== orgId) return false;
    if (type && o.type !== type) return false;
    if (cat && String(o.category ?? '').toLowerCase() !== cat) return false;
    if (!q) return true;
    const hay = `${o.title} ${o.organization} ${o.location} ${o.category} ${(o.tags ?? []).join(' ')}`.toLowerCase();
    return hay.includes(q);
  });

  // newest first if createdAt exists, else keep stable
  filtered.sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));
  return applyCursorPage(filtered, req.page);
}

export function mockListRecommendations(
  snapshot: ApiSnapshot,
  currentUser: User | null,
  req: ListRecommendationsRequest,
): ListRecommendationsResult {
  const limit = Math.min(Math.max(1, req.limit ?? 12), 24);
  if (!currentUser) return { items: [] };
  const appliedIds = new Set(
    snapshot.applications.filter((a) => a.volunteerId === currentUser.id).map((a) => a.opportunityId),
  );
  const categories = new Set(
    snapshot.applications
      .filter((a) => a.volunteerId === currentUser.id)
      .map((a) => {
        const opp = snapshot.opportunities.find((o) => o.id === a.opportunityId);
        return opp?.category;
      })
      .filter((c): c is string => !!c),
  );
  const notApplied = snapshot.opportunities.filter(
    (o) => !appliedIds.has(o.id) && !o.isHidden && !o.isClosed,
  );
  const withReason = notApplied.map((opp, i) => ({
    opportunity: opp,
    reason: categories.has(opp.category) ? 'pages.recommendations.reason.sameCategory' : 'pages.recommendations.reason.default',
    mlScore: i === 0 ? 0.85 : i === 1 ? 0.78 : 0.72,
    mlReasons: [
      'Совпадение по категориям: экология',
      'Ваш город совпадает',
      i === 0 ? 'Похожие волонтёры участвовали в этой инициативе' : 'Высокое текстовое сходство с вашим профилем',
    ],
    mlAlgorithm: i < 2 ? 'hybrid' : 'bert_only',
    bertScore: i < 2 ? 0.72 : 0.68,
    cfScore: i < 2 ? 0.81 : null,
  }));
  withReason.sort((a, b) => (categories.has(b.opportunity.category) ? 1 : 0) - (categories.has(a.opportunity.category) ? 1 : 0));
  const items = withReason.slice(0, limit).map((item, i) => ({
    ...item,
    sentimentBoost: i === 0 ? 0.09 : i === 1 ? 0.06 : 0,
  }));
  return { items };
}

export function mockCreateReview(
  _snapshot: ApiSnapshot,
  currentUser: User | null,
  req: CreateReviewRequest,
): CreateReviewResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', {});
  return {
    id: `rev_${Date.now()}_${Math.random().toString(36).slice(2)}`,
    opportunityId: req.opportunityId,
    rating: req.rating,
    text: req.text ?? null,
  };
}

export function mockGetOpportunitySentiment(
  _snapshot: ApiSnapshot,
  _currentUser: User | null,
  _opportunityId: string,
): OpportunitySentiment {
  return {
    overallScore: 0.82,
    label: 'positive',
    reviewCount: 7,
    positiveRatio: 0.86,
    negativeRatio: 0.14,
    topEmotions: ['радость', 'энтузиазм'],
    sentimentBoost: 0.09,
  };
}

export function mockListApplications(snapshot: ApiSnapshot, _currentUser: User | null, req: ListApplicationsRequest): ListApplicationsResult {
  const filtered = snapshot.applications.filter((a) => {
    if (req.volunteerId && a.volunteerId !== req.volunteerId) return false;
    if (req.opportunityId && a.opportunityId !== req.opportunityId) return false;
    if (req.status && a.status !== req.status) return false;
    if (req.organizerId) {
      const opp = snapshot.opportunities.find((o) => o.id === a.opportunityId);
      if (!opp || opp.organizerId !== req.organizerId) return false;
    }
    return true;
  });
  filtered.sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));
  const page = applyCursorPage(filtered, req.page);
  const items = page.items.map((app) => ({
    ...app,
    mlScore: 0.75,
    mlReasons: ['Навыки: помощь'],
  }));
  return { ...page, items };
}

export function mockListConversations(snapshot: ApiSnapshot, _currentUser: User | null, req: ListConversationsRequest): ListConversationsResult {
  const filtered = snapshot.conversations.filter((c) => {
    if (req.volunteerId && c.volunteerId !== req.volunteerId) return false;
    if (req.organizerId && c.organizerId !== req.organizerId) return false;
    if (req.opportunityId && c.opportunityId !== req.opportunityId) return false;
    return true;
  });
  // sort by last message timestamp string (demo)
  filtered.sort((a, b) => {
    const al = a.messages.length ? a.messages[a.messages.length - 1].timestamp : '';
    const bl = b.messages.length ? b.messages[b.messages.length - 1].timestamp : '';
    return String(bl).localeCompare(String(al));
  });
  return applyCursorPage(filtered, req.page);
}

export function mockEnsureConversationForApplication(
  snapshot: ApiSnapshot,
  _currentUser: User | null,
  req: EnsureConversationForApplicationRequest,
): EnsureConversationForApplicationResult {
  const existing = snapshot.conversations.find((c) => c.applicationId === req.applicationId);
  if (existing) return { conversation: existing };
  const app = snapshot.applications.find((a) => a.id === req.applicationId);
  if (!app) throw new ApiError('Application not found', 'NOT_FOUND', { status: 404 });
  return { conversation: createConversationForApplication(snapshot, app) };
}

export function mockListMessages(snapshot: ApiSnapshot, currentUser: User | null, req: ListMessagesRequest): ListMessagesResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  const conv = snapshot.conversations.find((c) => c.id === req.conversationId);
  if (!conv) throw new ApiError('Conversation not found', 'NOT_FOUND', { status: 404 });
  if (conv.volunteerId !== currentUser.id && conv.organizerId !== currentUser.id) {
    throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });
  }
  return applyCursorPage([...conv.messages], req.page);
}

export function mockMarkConversationRead(snapshot: ApiSnapshot, currentUser: User | null, conversationId: string): MarkConversationReadResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  const conv = snapshot.conversations.find((c) => c.id === conversationId);
  if (!conv) throw new ApiError('Conversation not found', 'NOT_FOUND', { status: 404 });
  if (conv.volunteerId !== currentUser.id && conv.organizerId !== currentUser.id) {
    throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });
  }
  return { ok: true };
}

export function mockListAuditEvents(snapshot: ApiSnapshot, currentUser: User | null, req: ListAuditEventsRequest): ListAuditEventsResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  if (currentUser.role !== UserRole.ADMIN) throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });

  const list = (snapshot.auditEvents ?? []).filter((e) => {
    if (req.actorId && e.actorId !== req.actorId) return false;
    if (req.targetType && e.targetType !== req.targetType) return false;
    if (req.targetId && e.targetId !== req.targetId) return false;
    return true;
  });
  list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return applyCursorPage(list, req.page);
}

export function mockTrackEvent(_snapshot: ApiSnapshot, currentUser: User | null, req: TrackEventRequest): TrackEventResult {
  if (!req.name?.trim()) throw new ApiError('Validation', 'VALIDATION', { status: 400 });
  const event: ProductEvent = {
    id: `evt_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    name: req.name.trim(),
    actorId: currentUser?.id,
    actorRole: currentUser?.role,
    occurredAt: req.occurredAt ?? nowIso(),
    props: req.props,
  };
  return { event };
}

export function mockListProductEvents(snapshot: ApiSnapshot, currentUser: User | null, req: ListProductEventsRequest): ListProductEventsResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  if (currentUser.role !== UserRole.ADMIN) throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });

  const list = (snapshot.productEvents ?? []).filter((e) => {
    if (req.name && e.name !== req.name) return false;
    if (req.actorId && e.actorId !== req.actorId) return false;
    return true;
  });
  list.sort((a, b) => String(b.occurredAt).localeCompare(String(a.occurredAt)));
  return applyCursorPage(list, req.page);
}

const AB_MOCK_DELAY_MS = 550;

export async function mockGetAbComparison(_volunteerId?: string): Promise<GetAbComparisonResult> {
  await new Promise((r) => setTimeout(r, AB_MOCK_DELAY_MS));
  return {
    volunteer: {
      id: 'mock-vol-1',
      name: 'Анна Петрова',
      city: 'Москва',
      categories: ['экология', 'дети'],
      skills: ['организация', 'коммуникация'],
    },
    mlResults: [
      { opportunityId: '1', title: 'Уборка парка Сокольники', score: 0.87, reasons: ['Совпадение по категориям: экология', 'Ваш город: Москва', 'Высокое текстовое сходство'], algorithm: 'ml' },
      { opportunityId: '2', title: 'Помощь детям в больнице', score: 0.81, reasons: ['Совпадение по категориям: дети', 'Навыки: коммуникация'], algorithm: 'ml' },
      { opportunityId: '3', title: 'Экологический субботник', score: 0.76, reasons: ['Совпадение по категориям: экология', 'Высокое текстовое сходство'], algorithm: 'ml' },
      { opportunityId: '4', title: 'Детский праздник', score: 0.71, reasons: ['Совпадение по категориям: дети'], algorithm: 'ml' },
      { opportunityId: '5', title: 'Озеленение двора', score: 0.65, reasons: ['Совпадение по категориям: экология'], algorithm: 'ml' },
      { opportunityId: '6', title: 'Сопровождение детей', score: 0.58, reasons: ['Категория: дети', 'Навыки: организация'], algorithm: 'ml' },
      { opportunityId: '7', title: 'Раздельный сбор', score: 0.51, reasons: ['Экология'], algorithm: 'ml' },
      { opportunityId: '8', title: 'Мастер-класс для детей', score: 0.44, reasons: ['Дети'], algorithm: 'ml' },
      { opportunityId: '9', title: 'Парк Победы', score: 0.38, reasons: ['Город', 'Экология'], algorithm: 'ml' },
      { opportunityId: '10', title: 'Волонтёры в больнице', score: 0.31, reasons: ['Дети'], algorithm: 'ml' },
    ],
    ruleResults: [
      { opportunityId: '1', title: 'Уборка парка Сокольники', score: null, reasons: ['Город и категория: экология'], algorithm: 'rule-based' },
      { opportunityId: '3', title: 'Экологический субботник', score: null, reasons: ['Совпадение по категории: экология'], algorithm: 'rule-based' },
      { opportunityId: '2', title: 'Помощь детям в больнице', score: null, reasons: ['Совпадение по категории: дети'], algorithm: 'rule-based' },
      { opportunityId: '4', title: 'Детский праздник', score: null, reasons: ['Совпадение по категории: дети'], algorithm: 'rule-based' },
      { opportunityId: '5', title: 'Озеленение двора', score: null, reasons: ['Совпадение по категории: экология'], algorithm: 'rule-based' },
      { opportunityId: '11', title: 'Субботник в парке', score: null, reasons: ['Совпадение по городу'], algorithm: 'rule-based' },
      { opportunityId: '12', title: 'Экоакция', score: null, reasons: ['Совпадение по категории: экология'], algorithm: 'rule-based' },
      { opportunityId: '13', title: 'Дети и природа', score: null, reasons: ['Совпадение по категории: дети'], algorithm: 'rule-based' },
      { opportunityId: '14', title: 'Помощь приюту', score: null, reasons: ['Совпадение по городу'], algorithm: 'rule-based' },
      { opportunityId: '15', title: 'Образовательный проект', score: null, reasons: ['Совпадение по категории: дети'], algorithm: 'rule-based' },
    ],
    mlAvailable: true,
    metrics: {
      avgMlScore: 0.62,
      overlap: 6,
      mlExclusive: 4,
      ruleExclusive: 4,
      mlCoverageScore: 0.92,
      mlDiversity: 0.74,
      ruleDiversity: 0.45,
    },
    totalOpportunities: 20,
    generatedAt: nowIso(),
  };
}

const MOCK_BADGES_ALL: BadgeItem[] = [
  { id: 'first_application', name: 'Первый шаг', description: 'Подал первую заявку', emoji: '🌱', color: 'green', category: 'first_steps', earned: true, earnedAt: '2026-01-15T10:00:00Z', isNew: false },
  { id: 'first_approved', name: 'Добро пожаловать', description: 'Первая заявка одобрена', emoji: '✅', color: 'emerald', category: 'first_steps', earned: true, earnedAt: '2026-01-20T12:00:00Z', isNew: false },
  { id: 'profile_complete', name: 'Готов к делу', description: 'Заполнены город, био и навыки', emoji: '⚡', color: 'yellow', category: 'first_steps', earned: true, earnedAt: '2026-01-18T09:00:00Z', isNew: true },
  { id: 'first_hour', name: 'Первый час', description: 'Записан первый волонтёрский час', emoji: '⏱️', color: 'blue', category: 'first_steps', earned: true, earnedAt: '2026-02-01T14:00:00Z', isNew: true },
  { id: 'applications_5', name: 'Активный волонтёр', description: 'Подано 5 заявок', emoji: '🔥', color: 'orange', category: 'activity', earned: true, earnedAt: '2026-02-10T11:00:00Z', isNew: false },
  { id: 'applications_10', name: 'Опытный волонтёр', description: 'Подано 10 заявок', emoji: '💪', color: 'red', category: 'activity', earned: true, earnedAt: '2026-02-25T16:00:00Z', isNew: true },
  { id: 'applications_25', name: 'Ветеран', description: 'Подано 25 заявок', emoji: '🏅', color: 'gold', category: 'activity', earned: true, earnedAt: null, isNew: false },
  { id: 'hours_10', name: '10 часов', description: '10 волонтёрских часов', emoji: '⏰', color: 'blue', category: 'activity', earned: true, earnedAt: '2026-02-15T10:00:00Z', isNew: false },
  { id: 'hours_50', name: '50 часов', description: '50 волонтёрских часов', emoji: '🕐', color: 'indigo', category: 'activity', earned: false, earnedAt: null, isNew: false },
  { id: 'hours_100', name: '100 часов', description: '100 волонтёрских часов', emoji: '💯', color: 'violet', category: 'activity', earned: false, earnedAt: null, isNew: false },
  { id: 'categories_3', name: 'Разносторонний', description: 'Заявки в 3+ разных категориях', emoji: '🌈', color: 'pink', category: 'diversity', earned: false, earnedAt: null, isNew: false },
  { id: 'categories_5', name: 'Универсальный', description: 'Заявки в 5+ разных категориях', emoji: '🦋', color: 'purple', category: 'diversity', earned: false, earnedAt: null, isNew: false },
  { id: 'cities_2', name: 'Путешественник', description: 'Заявки в 2+ разных городах', emoji: '🗺️', color: 'teal', category: 'diversity', earned: false, earnedAt: null, isNew: false },
  { id: 'certificate_1', name: 'Сертифицированный', description: 'Получен первый сертификат', emoji: '🎓', color: 'blue', category: 'excellence', earned: false, earnedAt: null, isNew: false },
  { id: 'certificate_5', name: 'Профессионал', description: 'Получено 5 сертификатов', emoji: '🏆', color: 'gold', category: 'excellence', earned: false, earnedAt: null, isNew: false },
  { id: 'approved_rate_80', name: 'Надёжный', description: '80%+ одобренных заявок (мин. 5)', emoji: '🎯', color: 'green', category: 'excellence', earned: false, earnedAt: null, isNew: false },
  { id: 'streak_3', name: 'Постоянство', description: 'Заявки в 3 месяца подряд', emoji: '📅', color: 'orange', category: 'excellence', earned: false, earnedAt: null, isNew: false },
  { id: 'early_adopter', name: 'Первопроходец', description: 'В числе первых 100 пользователей', emoji: '🚀', color: 'violet', category: 'special', earned: false, earnedAt: null, isNew: false },
  { id: 'top_volunteer', name: 'Топ волонтёр', description: 'Топ-10% по часам за месяц', emoji: '⭐', color: 'yellow', category: 'special', earned: false, earnedAt: null, isNew: false },
  { id: 'recommendation_used', name: 'По рекомендации', description: 'Подал заявку по ML-рекомендации', emoji: '🤖', color: 'indigo', category: 'special', earned: false, earnedAt: null, isNew: false },
];

export function mockGetMyBadges(): GetMyBadgesResult {
  return MOCK_BADGES_ALL;
}

export function mockGetUserBadges(_userId: string): GetUserBadgesResult {
  return MOCK_BADGES_ALL.filter((b) => b.earned).slice(0, 5);
}

export function mockMarkBadgesSeen(): { ok: boolean } {
  return { ok: true };
}

export function mockGetNewBadgeCount(): GetNewBadgeCountResult {
  return { count: 3 };
}

export function mockApplyToOpportunity(snapshot: ApiSnapshot, currentUser: User | null, req: ApplyToOpportunityRequest): ApplyToOpportunityResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });

  const opp = snapshot.opportunities.find(o => o.id === req.opportunityId);
  if (!opp) throw new ApiError('Opportunity not found', 'NOT_FOUND', { status: 404 });
  if (opp.isHidden || opp.isArchived) throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });
  if (opp.isClosed) throw new ApiError('Conflict', 'CONFLICT', { status: 409 });

  const alreadyApplied = snapshot.applications.some(a => a.opportunityId === req.opportunityId && a.volunteerId === currentUser.id);
  if (alreadyApplied) throw new ApiError('Already applied', 'CONFLICT', { status: 409 });

  const locale = normalizeLocale(currentUser.locale ?? i18n.language);
  const application: Application = {
    id: `app_${Date.now()}`,
    opportunityId: req.opportunityId,
    volunteerId: currentUser.id,
    volunteerName: currentUser.name,
    status: ApplicationStatus.PENDING,
    appliedDate: formatAppliedDate(locale),
    createdAt: nowIso(),
    method: req.method ?? ApplicationMethod.ONE_CLICK,
    form: req.form,
  };

  const conversation = createConversationForApplication(snapshot, application);
  return { application, conversation };
}

// --- Opportunities CRUD ---

export function mockCreateOpportunity(snapshot: ApiSnapshot, currentUser: User | null, req: CreateOpportunityRequest): CreateOpportunityResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  if (currentUser.role !== UserRole.ORGANIZER && currentUser.role !== UserRole.ADMIN) throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });
  const isDraft = req.isDraft === true;
  if (!req.title?.trim()) throw new ApiError('Validation', 'VALIDATION', { status: 400 });
  if (!isDraft && !req.description?.trim()) throw new ApiError('Validation', 'VALIDATION', { status: 400 });

  const now = nowIso();
  const opportunity: Opportunity = {
    ...req,
    id: `opp_${Date.now()}`,
    organizerId: req.organizerId ?? currentUser.id,
    organization: req.organization ?? currentUser.name,
    spotsFilled: 0,
    createdAt: now,
    updatedAt: now,
    isArchived: false,
    isClosed: false,
    isDraft: isDraft,
  };
  return { opportunity };
}

export function mockUpdateOpportunity(snapshot: ApiSnapshot, currentUser: User | null, req: UpdateOpportunityRequest): UpdateOpportunityResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  const found = snapshot.opportunities.find(o => o.id === req.id);
  if (!found) throw new ApiError('Not found', 'NOT_FOUND', { status: 404 });
  const isOwner = currentUser.id === found.organizerId;
  const isAdmin = currentUser.role === UserRole.ADMIN;
  if (!isOwner && !isAdmin) throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });

  const opportunity: Opportunity = {
    ...found,
    ...req.patch,
    updatedAt: nowIso(),
  };
  return { opportunity };
}

export function mockSendMessage(snapshot: ApiSnapshot, req: SendMessageRequest): SendMessageResult {
  const conv = snapshot.conversations.find(c => c.id === req.conversationId);
  if (!conv) throw new ApiError('Conversation not found', 'NOT_FOUND', { status: 404 });

  const message: Message = {
    id: `msg_${Date.now()}`,
    senderId: req.senderId,
    text: req.text,
    timestamp: timeHHMM(),
    isSystem: false,
    attachments: req.attachments?.length ? (req.attachments as Attachment[]) : undefined,
  };

  return { message };
}

export function mockUpdateApplicationStatus(snapshot: ApiSnapshot, req: UpdateApplicationStatusRequest): UpdateApplicationStatusResult {
  const app = snapshot.applications.find(a => a.id === req.applicationId);
  if (!app) throw new ApiError('Application not found', 'NOT_FOUND', { status: 404 });

  const application: Application = { ...app, status: req.status };
  const conv = snapshot.conversations.find(c => c.applicationId === req.applicationId);
  if (!conv) throw new ApiError('Conversation not found', 'NOT_FOUND', { status: 404 });

  const statusText =
    req.status === ApplicationStatus.APPROVED
      ? i18n.t('messages.system.approved')
      : req.status === ApplicationStatus.REJECTED
      ? i18n.t('messages.system.rejected')
      : i18n.t('messages.system.updated');

  const systemMessage = createSystemMessage(statusText);
  const conversation: Conversation = { ...conv, applicationStatus: req.status, messages: [...conv.messages, systemMessage] };

  return { application, conversation, systemMessage };
}

export function mockUpdateMe(snapshot: ApiSnapshot, currentUser: User | null, patch: UpdateMeRequest): UpdateMeResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  const user: User = {
    ...currentUser,
    ...patch,
    settings: patch.settings ? { ...(currentUser.settings ?? {}), ...patch.settings } : currentUser.settings,
  };
  return { user };
}

export function mockCancelApplication(snapshot: ApiSnapshot, currentUser: User | null, req: CancelApplicationRequest): CancelApplicationResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  const app = snapshot.applications.find(a => a.id === req.applicationId);
  if (!app) throw new ApiError('Application not found', 'NOT_FOUND', { status: 404 });
  // permission checks are backend responsibility; keep minimal here
  return { applicationId: req.applicationId };
}

// --- Org verification ---

export function mockSubmitOrgVerification(
  snapshot: ApiSnapshot,
  currentUser: User | null,
  req: SubmitOrgVerificationRequest
): SubmitOrgVerificationResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  if (![UserRole.ORGANIZER, UserRole.ADMIN].includes(currentUser.role)) throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });
  if (!req.orgName?.trim() || !req.contactName?.trim() || !req.contactEmail?.trim()) {
    throw new ApiError('Validation', 'VALIDATION', { status: 400 });
  }
  const now = nowIso();
  const request: OrgVerificationRequest = {
    id: `ver_${Date.now()}`,
    status: OrgVerificationStatus.IN_REVIEW,
    submittedAt: now,
    updatedAt: now,
    ...req,
  };
  return { request };
}

export function mockSetOrgVerificationStatus(
  snapshot: ApiSnapshot,
  currentUser: User | null,
  req: SetOrgVerificationStatusRequest
): SetOrgVerificationStatusResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  if (currentUser.role !== UserRole.ADMIN) throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });
  const list = snapshot.orgVerifications ?? [];
  const found = list.find(r => r.id === req.id);
  if (!found) throw new ApiError('Not found', 'NOT_FOUND', { status: 404 });
  const request: OrgVerificationRequest = { ...found, status: req.status, reviewerNote: req.reviewerNote, updatedAt: nowIso() };
  return { request };
}

// --- Moderation ---

export function mockSetModerationStatus(
  snapshot: ApiSnapshot,
  currentUser: User | null,
  req: SetModerationStatusRequest
): SetModerationStatusResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  if (![UserRole.ADMIN, UserRole.MODERATOR].includes(currentUser.role)) throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });
  const list = snapshot.moderationReports ?? [];
  const found = list.find(r => r.id === req.id);
  if (!found) throw new ApiError('Not found', 'NOT_FOUND', { status: 404 });
  const prevStatus = found.status;
  const historyEntry: ModerationReportHistoryEntry = {
    id: `mh_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    reportId: found.id,
    actorId: currentUser.id,
    actorName: currentUser.name,
    action: req.status as any,
    fromStatus: prevStatus,
    toStatus: req.status,
    note: req.note,
    createdAt: nowIso(),
  };
  const history = [...(found.history ?? []), historyEntry];
  const report: ModerationReport = {
    ...found,
    status: req.status,
    lastActionNote: req.note ?? found.lastActionNote,
    assignedToUserId: req.status === ModerationReportStatus.IN_REVIEW ? (found.assignedToUserId ?? currentUser.id) : found.assignedToUserId,
    history,
    updatedAt: nowIso(),
  };
  return { report };
}

export function mockAssignModerationReport(
  snapshot: ApiSnapshot,
  currentUser: User | null,
  req: AssignModerationReportRequest
): AssignModerationReportResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  if (![UserRole.ADMIN, UserRole.MODERATOR].includes(currentUser.role)) throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });
  const found = (snapshot.moderationReports ?? []).find(r => r.id === req.id);
  if (!found) throw new ApiError('Not found', 'NOT_FOUND', { status: 404 });
  const assignee = req.assignedToUserId ? snapshot.users.find((u) => u.id === req.assignedToUserId) : null;
  const historyEntry: ModerationReportHistoryEntry = {
    id: `mh_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    reportId: found.id,
    actorId: currentUser.id,
    actorName: currentUser.name,
    action: 'ASSIGNED',
    note: assignee ? assignee.name : undefined,
    createdAt: nowIso(),
  };
  const report: ModerationReport = {
    ...found,
    assignedToUserId: req.assignedToUserId ?? undefined,
    history: [...(found.history ?? []), historyEntry],
    updatedAt: nowIso(),
  };
  return { report };
}

export function mockCreateModerationReport(
  _snapshot: ApiSnapshot,
  currentUser: User | null,
  req: CreateModerationReportRequest
): CreateModerationReportResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  const now = nowIso();
  const id = `rep_${Date.now()}`;
  const report: ModerationReport = {
    id,
    status: ModerationReportStatus.OPEN,
    targetType: req.targetType,
    targetId: req.targetId,
    targetLabel: req.targetLabel ?? req.targetType,
    reason: req.reason,
    details: req.details,
    reporterId: currentUser.id,
    createdAt: now,
    updatedAt: now,
    history: [
      {
        id: `mh_${Date.now()}_${Math.random().toString(16).slice(2)}`,
        reportId: id,
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'OPEN',
        toStatus: ModerationReportStatus.OPEN,
        createdAt: now,
      },
    ],
  };
  return { report };
}

export function mockListModerationReports(
  snapshot: ApiSnapshot,
  currentUser: User | null,
  req: ListModerationReportsRequest
): ListModerationReportsResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  let list = snapshot.moderationReports ?? [];
  if (![UserRole.ADMIN, UserRole.MODERATOR].includes(currentUser.role)) {
    list = list.filter((r) => r.reporterId === currentUser.id);
  }
  if (req.status) list = list.filter((r) => r.status === req.status);
  if (req.targetType) list = list.filter((r) => r.targetType === req.targetType);
  if (req.assignedToUserId !== undefined) {
    list = list.filter((r) => (r.assignedToUserId ?? null) === (req.assignedToUserId || null));
  }
  list = [...list].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return applyCursorPage(list, req.page);
}

// --- Hours ---

export function mockAddHourEntry(
  snapshot: ApiSnapshot,
  currentUser: User | null,
  req: AddHourEntryRequest
): AddHourEntryResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  if (currentUser.role !== UserRole.VOLUNTEER) throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });
  if (!req.opportunityTitle?.trim() || !req.date || !Number.isFinite(req.hours) || req.hours <= 0 || req.hours > 24) {
    throw new ApiError('Validation', 'VALIDATION', { status: 400 });
  }
  const now = nowIso();
  const entry: HourEntry = {
    id: `h_${Date.now()}`,
    status: req.status ?? HourEntryStatus.PENDING,
    createdAt: now,
    updatedAt: now,
    ...req,
  };
  return { entry };
}

export function mockSetHourEntryStatus(
  snapshot: ApiSnapshot,
  currentUser: User | null,
  req: SetHourEntryStatusRequest
): SetHourEntryStatusResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  if (![UserRole.ADMIN, UserRole.MODERATOR, UserRole.ORGANIZER].includes(currentUser.role)) throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });
  const list = snapshot.hourEntries ?? [];
  const found = list.find(h => h.id === req.id);
  if (!found) throw new ApiError('Not found', 'NOT_FOUND', { status: 404 });
  const entry: HourEntry = { ...found, status: req.status as any, reviewerNote: req.reviewerNote, updatedAt: nowIso() };
  return { entry };
}

export function mockGenerateCertificate(
  snapshot: ApiSnapshot,
  currentUser: User | null,
  req: GenerateCertificateRequest
): GenerateCertificateResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  if (currentUser.role !== UserRole.VOLUNTEER) throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });
  const list = snapshot.hourEntries ?? [];
  const total = list
    .filter(h => h.volunteerId === currentUser.id && h.status === HourEntryStatus.VERIFIED)
    .reduce((acc, h) => acc + h.hours, 0);
  if (total <= 0) return { certificate: null };
  const certificate: Certificate = {
    id: `cert_${Date.now()}`,
    volunteerId: currentUser.id,
    issuedAt: nowIso(),
    periodLabel: req.periodLabel,
    hoursTotal: total,
  };
  return { certificate };
}

// --- Admin: users & roles ---

export function mockSetUserRole(snapshot: ApiSnapshot, currentUser: User | null, req: SetUserRoleRequest): SetUserRoleResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  if (currentUser.role !== UserRole.ADMIN) throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });
  if (!req.userId) throw new ApiError('Validation', 'VALIDATION', { status: 400 });

  if (req.userId === currentUser.id && req.role !== UserRole.ADMIN) {
    throw new ApiError('Cannot self-demote', 'FORBIDDEN', { status: 403 });
  }

  const found = snapshot.users.find(u => u.id === req.userId);
  if (!found) throw new ApiError('Not found', 'NOT_FOUND', { status: 404 });

  const user: User = { ...found, role: req.role };
  const auditEvent = createAuditEvent({
    actorId: currentUser.id,
    actorRole: currentUser.role,
    action: 'SET_USER_ROLE',
    targetType: 'USER',
    targetId: req.userId,
    details: { from: found.role, to: req.role },
  });

  return { user, auditEvent };
}

export function mockSetUserStatus(snapshot: ApiSnapshot, currentUser: User | null, req: SetUserStatusRequest): SetUserStatusResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  if (currentUser.role !== UserRole.ADMIN) throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });
  if (!req.userId) throw new ApiError('Validation', 'VALIDATION', { status: 400 });

  if (req.userId === currentUser.id && req.status !== UserStatus.ACTIVE) {
    throw new ApiError('Cannot self-disable', 'FORBIDDEN', { status: 403 });
  }

  const found = snapshot.users.find(u => u.id === req.userId);
  if (!found) throw new ApiError('Not found', 'NOT_FOUND', { status: 404 });

  const user: User = { ...found, status: req.status };
  const auditEvent = createAuditEvent({
    actorId: currentUser.id,
    actorRole: currentUser.role,
    action: 'SET_USER_STATUS',
    targetType: 'USER',
    targetId: req.userId,
    details: { from: found.status ?? UserStatus.ACTIVE, to: req.status },
  });

  return { user, auditEvent };
}

export function mockSetOpportunityVisibility(
  snapshot: ApiSnapshot,
  currentUser: User | null,
  req: SetOpportunityVisibilityRequest
): SetOpportunityVisibilityResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  if (currentUser.role !== UserRole.ADMIN) throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });
  if (!req.opportunityId) throw new ApiError('Validation', 'VALIDATION', { status: 400 });

  const found = snapshot.opportunities.find(o => o.id === req.opportunityId);
  if (!found) throw new ApiError('Not found', 'NOT_FOUND', { status: 404 });

  const opportunity: Opportunity = {
    ...found,
    isHidden: req.hidden,
    hiddenReason: req.hidden ? (req.reason ?? found.hiddenReason) : undefined,
    hiddenAt: req.hidden ? nowIso() : undefined,
  };
  const auditEvent = createAuditEvent({
    actorId: currentUser.id,
    actorRole: currentUser.role,
    action: 'SET_OPPORTUNITY_VISIBILITY',
    targetType: 'OPPORTUNITY',
    targetId: req.opportunityId,
    details: { hidden: req.hidden, reason: req.reason },
  });
  return { opportunity, auditEvent };
}

export function mockUpdatePlatformSettings(
  snapshot: ApiSnapshot,
  currentUser: User | null,
  req: UpdatePlatformSettingsRequest
): UpdatePlatformSettingsResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  if (currentUser.role !== UserRole.ADMIN) throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });

  const settings: PlatformSettings = {
    categories: (req.settings.categories ?? []).map((c) => c.trim()).filter(Boolean),
    maxFilesPerUpload: req.settings.maxFilesPerUpload,
    maxUploadSizeBytes: req.settings.maxUploadSizeBytes,
    allowedMimeTypes: (req.settings.allowedMimeTypes ?? []).map((m) => m.trim()).filter(Boolean),
  };

  if (!settings.categories.length || !Number.isFinite(settings.maxFilesPerUpload) || settings.maxFilesPerUpload <= 0) {
    throw new ApiError('Validation', 'VALIDATION', { status: 400 });
  }
  if (!Number.isFinite(settings.maxUploadSizeBytes) || settings.maxUploadSizeBytes <= 0) {
    throw new ApiError('Validation', 'VALIDATION', { status: 400 });
  }

  const auditEvent = createAuditEvent({
    actorId: currentUser.id,
    actorRole: currentUser.role,
    action: 'UPDATE_PLATFORM_SETTINGS',
    targetType: 'SYSTEM',
    targetId: 'platform_settings',
    details: { prev: snapshot.platformSettings, next: settings },
  });

  return { settings, auditEvent };
}

// --- Organizations: team invites ---

function getMembershipRole(snapshot: ApiSnapshot, organizationId: string, userId: string): OrgMemberRole | null {
  const members = snapshot.orgMembers ?? [];
  const m = members.find((x) => x.organizationId === organizationId && x.userId === userId);
  return m?.role ?? null;
}

function canManageInvites(role: OrgMemberRole | null): boolean {
  return role === OrgMemberRole.OWNER || role === OrgMemberRole.MANAGER;
}

function canOrgWrite(role: OrgMemberRole | null): boolean {
  return !!role && role !== OrgMemberRole.VIEWER;
}

export function mockCreateOrgInvite(snapshot: ApiSnapshot, currentUser: User | null, req: CreateOrgInviteRequest): CreateOrgInviteResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  if (!req.organizationId || !req.email?.trim()) throw new ApiError('Validation', 'VALIDATION', { status: 400 });
  const email = req.email.trim().toLowerCase();
  if (!email.includes('@')) throw new ApiError('Validation', 'VALIDATION', { status: 400 });

  const role = getMembershipRole(snapshot, req.organizationId, currentUser.id);
  if (!canManageInvites(role) && currentUser.role !== UserRole.ADMIN) {
    throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });
  }

  const token = `inv_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const invite: OrgInvite = {
    id: `oi_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    organizationId: req.organizationId,
    email,
    role: req.role,
    token,
    status: OrgInviteStatus.PENDING,
    createdAt: nowIso(),
    createdByUserId: currentUser.id,
  };

  const auditEvent = createAuditEvent({
    actorId: currentUser.id,
    actorRole: currentUser.role,
    action: 'CREATE_ORG_INVITE',
    targetType: 'ORG_INVITE',
    targetId: invite.id,
    details: { organizationId: req.organizationId, email, role: req.role },
  });

  return { invite, auditEvent };
}

export function mockRevokeOrgInvite(snapshot: ApiSnapshot, currentUser: User | null, req: RevokeOrgInviteRequest): RevokeOrgInviteResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  if (!req.inviteId) throw new ApiError('Validation', 'VALIDATION', { status: 400 });
  const invites = snapshot.orgInvites ?? [];
  const found = invites.find((i) => i.id === req.inviteId);
  if (!found) throw new ApiError('Not found', 'NOT_FOUND', { status: 404 });

  const role = getMembershipRole(snapshot, found.organizationId, currentUser.id);
  if (!canManageInvites(role) && currentUser.role !== UserRole.ADMIN) {
    throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });
  }

  if (found.status !== OrgInviteStatus.PENDING) {
    throw new ApiError('Conflict', 'CONFLICT', { status: 409, details: { status: found.status } });
  }

  const invite: OrgInvite = { ...found, status: OrgInviteStatus.REVOKED, revokedAt: nowIso() };
  const auditEvent = createAuditEvent({
    actorId: currentUser.id,
    actorRole: currentUser.role,
    action: 'REVOKE_ORG_INVITE',
    targetType: 'ORG_INVITE',
    targetId: invite.id,
    details: { organizationId: invite.organizationId },
  });
  return { invite, auditEvent };
}

export function mockAcceptOrgInvite(snapshot: ApiSnapshot, currentUser: User | null, req: AcceptOrgInviteRequest): AcceptOrgInviteResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  if (!req.token?.trim()) throw new ApiError('Validation', 'VALIDATION', { status: 400 });
  const token = req.token.trim();

  const invites = snapshot.orgInvites ?? [];
  const found = invites.find((i) => i.token === token);
  if (!found) throw new ApiError('Not found', 'NOT_FOUND', { status: 404 });
  if (found.status !== OrgInviteStatus.PENDING) throw new ApiError('Conflict', 'CONFLICT', { status: 409 });

  // Security: accept only if logged-in email matches invite email
  const userEmail = (currentUser.email ?? '').trim().toLowerCase();
  if (userEmail !== found.email.trim().toLowerCase()) {
    throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403, details: { expectedEmail: found.email } });
  }

  const invite: OrgInvite = {
    ...found,
    status: OrgInviteStatus.ACCEPTED,
    acceptedAt: nowIso(),
    acceptedByUserId: currentUser.id,
  };

  const member: OrgMember = {
    id: `om_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    organizationId: found.organizationId,
    userId: currentUser.id,
    role: found.role,
    addedAt: nowIso(),
    invitedByUserId: found.createdByUserId,
  };

  const user: User = currentUser.role === UserRole.ORGANIZER ? currentUser : { ...currentUser, role: UserRole.ORGANIZER };

  const auditEvent = createAuditEvent({
    actorId: currentUser.id,
    actorRole: user.role,
    action: 'ACCEPT_ORG_INVITE',
    targetType: 'ORG_MEMBER',
    targetId: member.id,
    details: { organizationId: member.organizationId, role: member.role, inviteId: invite.id },
  });

  return { invite, member, user, auditEvent };
}

export function mockUpdateOrgConversationMeta(
  snapshot: ApiSnapshot,
  currentUser: User | null,
  req: UpdateOrgConversationMetaRequest
): UpdateOrgConversationMetaResult {
  if (!currentUser) throw new ApiError('Unauthorized', 'UNAUTHORIZED', { status: 401 });
  if (!req.organizationId || !req.conversationId) throw new ApiError('Validation', 'VALIDATION', { status: 400 });

  const role = getMembershipRole(snapshot, req.organizationId, currentUser.id);
  if (!canOrgWrite(role) && currentUser.role !== UserRole.ADMIN) {
    throw new ApiError('Forbidden', 'FORBIDDEN', { status: 403 });
  }

  const conv = snapshot.conversations.find((c) => c.id === req.conversationId);
  if (!conv) throw new ApiError('Not found', 'NOT_FOUND', { status: 404 });

  const metas = snapshot.orgConversationMetas ?? [];
  const existing = metas.find((m) => m.organizationId === req.organizationId && m.conversationId === req.conversationId) ?? null;

  const nextState = req.patch.state ?? existing?.state ?? OrgConversationState.OPEN;
  const nextNote = 'internalNote' in req.patch ? req.patch.internalNote : existing?.internalNote;

  const meta: OrgConversationMeta = existing
    ? {
        ...existing,
        state: nextState,
        internalNote: nextNote?.trim() || undefined,
        updatedAt: nowIso(),
        updatedByUserId: currentUser.id,
      }
    : {
        id: `ocm_${Date.now()}_${Math.random().toString(16).slice(2)}`,
        organizationId: req.organizationId,
        conversationId: req.conversationId,
        state: nextState,
        internalNote: nextNote?.trim() || undefined,
        updatedAt: nowIso(),
        updatedByUserId: currentUser.id,
      };

  const auditEvent = createAuditEvent({
    actorId: currentUser.id,
    actorRole: currentUser.role,
    action: 'UPDATE_ORG_CONVERSATION_META',
    targetType: 'ORG_CONVERSATION_META',
    targetId: meta.id,
    details: { organizationId: req.organizationId, conversationId: req.conversationId, patch: req.patch },
  });

  return { meta, auditEvent };
}
