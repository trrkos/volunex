
export enum UserRole {
  GUEST = 'GUEST',
  VOLUNTEER = 'VOLUNTEER',
  ORGANIZER = 'ORGANIZER',
  ADMIN = 'ADMIN',
  MODERATOR = 'MODERATOR'
}

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  DELETED = 'DELETED',
}

export interface UserSettings {
  notifications?: {
    email?: boolean;
    push?: boolean;
  };
  profile?: {
    isPublic?: boolean;
  };
  onboarding?: {
    completed?: boolean;
    completedAt?: string; // ISO
  };
  matching?: {
    categories?: string[];
    radiusKm?: number;
    remoteOk?: boolean;
  };
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status?: UserStatus;
  avatar: string;
  skills: string[];
  locale?: string;
  impactHours?: number;
  currentStreak?: number;
  longestStreak?: number;
  lastStreakActivityAt?: string;
  streakFreezeUsed?: boolean;
  bio?: string;
  city?: string;
  phone?: string;
  telegram?: string;
  settings?: UserSettings;
  isMentor?: boolean;
  mentorSince?: string;
  mentorBio?: string;
}

export type AuditTargetType =
  | 'USER'
  | 'OPPORTUNITY'
  | 'ORG_VERIFICATION'
  | 'MODERATION_REPORT'
  | 'ORG_INVITE'
  | 'ORG_MEMBER'
  | 'ORG_ASSIGNMENT'
  | 'ORG_CONVERSATION_META'
  | 'ORG_QUICK_REPLY'
  | 'SYSTEM';

export interface AuditEvent {
  id: string;
  actorId: string;
  actorRole: UserRole;
  action: string;
  targetType: AuditTargetType;
  targetId: string;
  details?: Record<string, unknown>;
  createdAt: string; // ISO
}

// --- Product analytics events (for funnels/AI loop) ---

export interface ProductEvent {
  id: string;
  name: string;
  actorId?: string; // can be undefined for anonymous events
  actorRole?: UserRole;
  occurredAt: string; // ISO
  props?: Record<string, unknown>;
}

// --- Notifications ---

export enum NotificationType {
  APPLICATION_STATUS_CHANGED = 'APPLICATION_STATUS_CHANGED',
  NEW_APPLICATION = 'NEW_APPLICATION',
  NEW_MESSAGE = 'NEW_MESSAGE',
  OPPORTUNITY_UPDATE = 'OPPORTUNITY_UPDATE',
  NEW_MODERATION_REPORT = 'NEW_MODERATION_REPORT',
  SYSTEM = 'SYSTEM',
}

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  link?: string;
  read: boolean;
  createdAt: string; // ISO
}

// --- Organizations & team access (workspace) ---

export enum OrgMemberRole {
  OWNER = 'OWNER',
  MANAGER = 'MANAGER',
  RECRUITER = 'RECRUITER',
  CONTENT = 'CONTENT',
  VIEWER = 'VIEWER',
}

export interface OrgMember {
  id: string;
  organizationId: string;
  userId: string;
  role: OrgMemberRole;
  addedAt: string; // ISO
  invitedByUserId?: string;
}

export enum OrgInviteStatus {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  REVOKED = 'REVOKED',
  EXPIRED = 'EXPIRED',
}

export interface OrgInvite {
  id: string;
  organizationId: string;
  email: string;
  role: OrgMemberRole;
  token: string;
  status: OrgInviteStatus;
  createdAt: string; // ISO
  createdByUserId: string;
  acceptedAt?: string;
  acceptedByUserId?: string;
  revokedAt?: string;
}

export enum OrgConversationPriority {
  LOW = 'LOW',
  NORMAL = 'NORMAL',
  HIGH = 'HIGH',
}

export enum OrgConversationState {
  OPEN = 'OPEN',
  WAITING_VOLUNTEER = 'WAITING_VOLUNTEER',
  NEEDS_REVIEW = 'NEEDS_REVIEW',
  DONE = 'DONE',
}

export interface OrgConversationAssignment {
  id: string;
  organizationId: string;
  conversationId: string;
  assignedToUserId?: string; // undefined = unassigned
  assignedByUserId: string;
  assignedAt: string; // ISO
  slaDueAt?: string; // ISO
  priority?: OrgConversationPriority;
}

export interface OrgConversationMeta {
  id: string;
  organizationId: string;
  conversationId: string;
  state: OrgConversationState;
  internalNote?: string;
  updatedAt: string; // ISO
  updatedByUserId: string;
}

export interface OrgQuickReply {
  id: string;
  organizationId: string;
  title: string;
  text: string;
  createdByUserId: string;
  createdAt: string; // ISO
}

export interface PlatformSettings {
  categories: string[];
  maxFilesPerUpload: number;
  maxUploadSizeBytes: number;
  allowedMimeTypes: string[];
  moderationSettings?: ModerationSettings;
}

export enum OpportunityType {
  EVENT = 'Event',
  REMOTE = 'Remote',
  LONG_TERM = 'Long-term'
}

export interface FormField {
  id: string;
  label: string;
  type: 'text' | 'textarea' | 'select' | 'checkbox' | 'number';
  required: boolean;
  placeholder?: string;
  options?: string[]; // for select type
}

export interface FormSchema {
  fields: FormField[];
}

export interface Opportunity {
  id: string;
  title: string;
  organizerId: string;
  organizationId: string;
  organization: string;
  orgIsVerified: boolean;
  orgAvgRating: number | null;
  orgReviewCount: number;
  location: string;
  geo?: { lat: number; lng: number }; // for map/distance (optional for remote/unknown)
  date: string;
  type: OpportunityType;
  description: string;
  imageUrl: string;
  category: string;
  spotsTotal: number;
  spotsFilled: number;
  tags: string[];
  createdAt?: string; // ISO
  updatedAt?: string; // ISO
  isArchived?: boolean;
  archivedAt?: string; // ISO
  isClosed?: boolean; // stop accepting new applications
  closedAt?: string; // ISO
  isHidden?: boolean; // admin moderation action
  hiddenReason?: string;
  hiddenAt?: string; // ISO
  isDraft?: boolean;
  formSchema?: FormSchema;
}

export enum ApplicationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  COMPLETED = 'COMPLETED',
  WAITLISTED = 'WAITLISTED',
}

export enum ApplicationMethod {
  ONE_CLICK = 'ONE_CLICK',
  FORM = 'FORM',
}

export interface ApplicationFormPayload {
  phone?: string;
  telegram?: string;
  motivation?: string;
  availability?: string;
  experience?: string;
  attachments?: Attachment[];
  customFields?: Record<string, string | boolean>;
}

export interface Application {
  id: string;
  opportunityId: string;
  volunteerId: string;
  status: ApplicationStatus;
  appliedDate: string;
  createdAt?: string; // ISO, for future backend sync
  method?: ApplicationMethod;
  form?: ApplicationFormPayload;
  volunteerName?: string; // Hydrated for organizer view
  mlScore?: number | null;
  mlReasons?: string[];
  waitlistPosition?: number | null;
}

// --- Reviews ---

export enum ReviewTargetType {
  USER = 'USER',
  ORGANIZATION = 'ORGANIZATION',
  OPPORTUNITY = 'OPPORTUNITY',
}

export interface Review {
  id: string;
  authorId: string;
  targetId: string;
  targetType: ReviewTargetType;
  opportunityId: string;
  rating: number; // 1..5
  text?: string;
  createdAt: string; // ISO
}

export interface StatMetric {
  label: string;
  value: string | number;
  change?: string; // e.g., "+12%"
  trend?: 'up' | 'down' | 'neutral';
}

// --- Messaging Types ---

export type AttachmentKind = 'image' | 'file';

export interface Attachment {
  id: string;
  kind: AttachmentKind;
  name: string;
  mimeType: string;
  size: number;
  url: string; // for now: object URL; later: CDN/S3 URL
}

export interface Message {
  id: string;
  senderId: string;
  text: string;
  timestamp: string;
  isSystem?: boolean; // True for status updates (e.g. "Application Approved")
  attachments?: Attachment[];
}

export interface Conversation {
  id: string;
  applicationId: string;
  volunteerId: string;
  volunteerName: string;
  volunteerAvatar: string;
  organizerId: string;
  organizerName: string;
  organizerAvatar: string;
  opportunityId: string;
  opportunityTitle: string; // Context
  applicationStatus: ApplicationStatus; // Context
  messages: Message[];
  unread: boolean;
}

// --- Org verification ---

export enum OrgVerificationStatus {
  NOT_SUBMITTED = 'NOT_SUBMITTED',
  IN_REVIEW = 'IN_REVIEW',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export interface OrgVerificationRequest {
  id: string;
  orgUserId: string; // organizer user id
  orgName: string;
  website?: string;
  inn?: string;
  contactName: string;
  contactEmail: string;
  contactPhone?: string;
  attachments: Attachment[];
  status: OrgVerificationStatus;
  submittedAt: string; // ISO
  updatedAt: string; // ISO
  reviewerNote?: string;
}

// --- Moderation ---

export enum ModerationTargetType {
  USER = 'USER',
  OPPORTUNITY = 'OPPORTUNITY',
  MESSAGE = 'MESSAGE',
}

export enum ModerationReportStatus {
  OPEN = 'OPEN',
  IN_REVIEW = 'IN_REVIEW',
  RESOLVED = 'RESOLVED',
  REJECTED = 'REJECTED',
}

export interface ModerationReportHistoryEntry {
  id: string;
  reportId: string;
  actorId: string;
  actorName: string;
  action: 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'REJECTED' | 'ASSIGNED';
  fromStatus?: ModerationReportStatus;
  toStatus?: ModerationReportStatus;
  note?: string;
  createdAt: string; // ISO
}

export interface ModerationReport {
  id: string;
  status: ModerationReportStatus;
  targetType: ModerationTargetType;
  targetId: string;
  targetLabel: string;
  reason: string;
  details?: string;
  reporterId?: string;
  assignedToUserId?: string;
  history?: ModerationReportHistoryEntry[];
  createdAt: string; // ISO
  updatedAt: string; // ISO
  lastActionNote?: string;
}

export interface ModerationSettings {
  slaHours: number;
  reportReasons: string[];
  resolveReasons: string[];
  rejectReasons: string[];
  noteTemplates: string[];
  /** Custom display text for note template keys; falls back to locale if missing */
  noteTemplateLabels?: Record<string, string>;
}

// --- Hours & Certificates ---

export enum HourEntryStatus {
  PENDING = 'PENDING',
  VERIFIED = 'VERIFIED',
  REJECTED = 'REJECTED',
}

export interface HourEntry {
  id: string;
  volunteerId: string;
  opportunityId: string;
  opportunityTitle: string;
  organizerId: string;
  date: string; // ISO date (yyyy-mm-dd)
  hours: number;
  note?: string;
  status: HourEntryStatus;
  createdAt: string; // ISO
  updatedAt: string; // ISO
  attachments?: Attachment[];
  reviewerNote?: string;
}

export interface Certificate {
  id: string;
  volunteerId: string;
  issuedAt: string; // ISO
  periodLabel: string;
  hoursTotal: number;
}
