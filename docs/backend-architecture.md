# Volunex Backend — production-grade architecture

**Scope:** NestJS, PostgreSQL, Prisma, Redis, S3, WebSocket.  
**Target scale:** до 1M пользователей.  
**Baseline:** текущий frontend и `api/contracts.ts`.

---

## 1. Backend modules (NestJS)

Модули сгруппированы по доменам; зависимости — через импорты и общие модули.

| Module | Responsibility | Key exports |
|--------|----------------|-------------|
| **ConfigModule** | Env, validation (JWT_SECRET, DATABASE_URL, REDIS_URL, S3_*, etc.) | ConfigService |
| **PrismaModule** | PrismaClient singleton, connect/disconnect on lifecycle | PrismaService |
| **AuthModule** | Login, register, JWT access/refresh, password reset, guards | AuthService, JwtStrategy, RefreshStrategy, Guards |
| **UsersModule** | CRUD profile, updateMe, get by id; role/status (admin) | UsersService, UsersController |
| **OrganizationsModule** | Organizations CRUD, org_members, org_invites, accept invite | OrganizationsService |
| **OpportunitiesModule** | CRUD opportunities, list (filters, cursor pagination), visibility (admin) | OpportunitiesService |
| **ApplicationsModule** | Apply, cancel, list, update status (organizer); creates conversation | ApplicationsService |
| **ConversationsModule** | List conversations, get one; org_conversation_assignments, meta, quick_replies | ConversationsService |
| **MessagesModule** | Send message, list messages (cursor); integrates with ChatGateway | MessagesService |
| **ChatModule** | WebSocket gateway: connection auth, rooms per conversation, typing, new message events | ChatGateway |
| **NotificationsModule** | Create notification, list (cursor), mark read; emit via WS; queue for email/push | NotificationsService, NotificationsGateway |
| **FilesModule** | Presigned upload URL (S3), attachment metadata (entity_type, entity_id), callback/confirm | FilesService, AttachmentsService |
| **HoursModule** | Hour entries CRUD, set status (organizer); certificates generate | HoursService, CertificatesService |
| **OrgVerificationModule** | Submit request, set status (admin), list | OrgVerificationService |
| **ModerationModule** | Reports list, set status, assign, history | ModerationService |
| **AdminModule** | Set user role/status, platform settings, audit log read, analytics (product events) | Reuses Users, Moderation, Settings, Audit |
| **AuditModule** | Write audit events (called from other services); list (admin) | AuditService |
| **AnalyticsModule** | Track product event, list events (admin) | AnalyticsService |
| **HealthModule** | /health (DB, Redis ping) | HealthController |

**Shared / infra:**

- **Guards:** JwtAuthGuard, RolesGuard (RBAC), OptionalJwtGuard (for public + optional user).
- **Decorators:** @CurrentUser(), @Roles().
- **Interceptors:** Transform response to match `api/contracts` shape; log errors; timeout.
- **Filters:** HttpExceptionFilter → consistent ApiError-like body (code, message).

Структура папок (рекомендуемая):

```
backend/src/
  common/           # guards, decorators, filters, interceptors
  config/
  modules/
    auth/
    users/
    organizations/
    opportunities/
    applications/
    conversations/
    messages/
    chat/           # WebSocket gateway
    notifications/
    files/
    hours/
    org-verification/
    moderation/
    admin/
    audit/
    analytics/
    health/
  prisma/
    schema.prisma
    migrations/
  app.module.ts
  main.ts
```

---

## 2. Prisma schema design

Ниже — полная схема, совместимая с `docs/database-schema-full.md` и `types.ts`. ID — `cuid()` или `uuid()` (один стиль по всему проекту).

```prisma
// prisma/schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ============ ENUMS ============
enum UserRole {
  GUEST
  VOLUNTEER
  ORGANIZER
  ADMIN
  MODERATOR
}

enum UserStatus {
  ACTIVE
  SUSPENDED
  DELETED
}

enum OrgMemberRole {
  OWNER
  MANAGER
  RECRUITER
  CONTENT
  VIEWER
}

enum OrgInviteStatus {
  PENDING
  ACCEPTED
  REVOKED
  EXPIRED
}

enum OrgConversationPriority {
  LOW
  NORMAL
  HIGH
}

enum OrgConversationState {
  OPEN
  WAITING_VOLUNTEER
  NEEDS_REVIEW
  DONE
}

enum OpportunityType {
  Event
  Remote
  Long-term
}

enum ApplicationStatus {
  PENDING
  APPROVED
  REJECTED
  COMPLETED
}

enum ApplicationMethod {
  ONE_CLICK
  FORM
}

enum ReviewTargetType {
  USER
  ORGANIZATION
}

enum OrgVerificationStatus {
  NOT_SUBMITTED
  IN_REVIEW
  APPROVED
  REJECTED
}

enum ModerationTargetType {
  USER
  OPPORTUNITY
  MESSAGE
}

enum ModerationReportStatus {
  OPEN
  IN_REVIEW
  RESOLVED
  REJECTED
}

enum HourEntryStatus {
  PENDING
  VERIFIED
  REJECTED
}

enum NotificationType {
  APPLICATION_STATUS_CHANGED
  NEW_MESSAGE
  OPPORTUNITY_UPDATE
  NEW_MODERATION_REPORT
  SYSTEM
}

enum AttachmentKind {
  image
  file
}

// ============ MODELS ============

model User {
  id           String    @id @default(cuid())
  email        String    @unique
  passwordHash String    @map("password_hash")
  name         String
  role         UserRole
  status       UserStatus @default(ACTIVE)
  avatar       String?
  skills       String[]   @default([])
  locale       String?
  impactHours  Int        @default(0) @map("impact_hours")
  bio          String?
  city         String?
  phone        String?
  telegram     String?
  settings     Json?
  createdAt    DateTime  @default(now()) @map("created_at")
  updatedAt    DateTime  @updatedAt @map("updated_at")

  // Relations
  orgMembersAsMember    OrgMember[]           @relation("OrgMemberUser")
  orgMembersAsInviter   OrgMember[]           @relation("OrgMemberInvitedBy")
  orgInvitesCreated     OrgInvite[]           @relation("OrgInviteCreatedBy")
  orgInvitesAccepted    OrgInvite[]           @relation("OrgInviteAcceptedBy")
  opportunities         Opportunity[]         @relation("OpportunityOrganizer")
  applications          Application[]         @relation("ApplicationVolunteer")
  conversationsAsVol   Conversation[]        @relation("ConversationVolunteer")
  conversationsAsOrg    Conversation[]        @relation("ConversationOrganizer")
  conversationReads     ConversationRead[]
  messages              Message[]
  reviewsAuthored       Review[]              @relation("ReviewAuthor")
  orgVerificationReqs   OrgVerificationRequest[] @relation("OrgVerificationUser")
  moderationReportReporter ModerationReport[] @relation("ModerationReporter")
  moderationReportAssigned ModerationReport[] @relation("ModerationAssigned")
  moderationReportHistory ModerationReportHistoryEntry[]
  hourEntries           HourEntry[]           @relation("HourEntryVolunteer")
  hourEntriesReviewer    HourEntry[]           @relation("HourEntryOrganizer")
  certificates          Certificate[]
  notifications         Notification[]
  auditEvents           AuditEvent[]
  productEvents         ProductEvent[]
  refreshTokens         RefreshToken[]

  @@index([email])
  @@index([role, status])
  @@map("users")
}

model RefreshToken {
  id        String   @id @default(cuid())
  userId    String   @map("user_id")
  token     String   @unique
  expiresAt DateTime @map("expires_at")
  createdAt DateTime @default(now()) @map("created_at")
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@index([userId])
  @@index([token])
  @@map("refresh_tokens")
}

model Organization {
  id            String   @id @default(cuid())
  name          String
  type          String?
  address       String?
  contactEmail  String?  @map("contact_email")
  contactPhone  String?  @map("contact_phone")
  createdAt     DateTime @default(now()) @map("created_at")
  updatedAt     DateTime @updatedAt @map("updated_at")

  members       OrgMember[]
  invites       OrgInvite[]
  opportunities Opportunity[]
  orgConversationAssignments OrgConversationAssignment[]
  orgConversationMeta        OrgConversationMeta[]
  orgQuickReplies            OrgQuickReply[]
  orgVerificationReqs        OrgVerificationRequest[]

  @@map("organizations")
}

model OrgMember {
  id             String        @id @default(cuid())
  organizationId String        @map("organization_id")
  userId         String        @map("user_id")
  role           OrgMemberRole
  addedAt        DateTime      @map("added_at")
  invitedByUserId String?       @map("invited_by_user_id")

  organization   Organization  @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  user           User          @relation("OrgMemberUser", fields: [userId], references: [id], onDelete: Cascade)
  invitedBy      User?         @relation("OrgMemberInvitedBy", fields: [invitedByUserId], references: [id])

  @@unique([organizationId, userId])
  @@index([organizationId])
  @@index([userId])
  @@map("org_members")
}

model OrgInvite {
  id               String         @id @default(cuid())
  organizationId   String         @map("organization_id")
  email            String
  role             OrgMemberRole
  token            String         @unique
  status           OrgInviteStatus
  createdAt        DateTime       @map("created_at")
  createdByUserId  String         @map("created_by_user_id")
  acceptedAt       DateTime?      @map("accepted_at")
  acceptedByUserId String?        @map("accepted_by_user_id")
  revokedAt        DateTime?      @map("revoked_at")

  organization     Organization   @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  createdBy        User           @relation("OrgInviteCreatedBy", fields: [createdByUserId], references: [id])
  acceptedBy       User?          @relation("OrgInviteAcceptedBy", fields: [acceptedByUserId], references: [id])

  @@index([organizationId, email])
  @@index([status])
  @@map("org_invites")
}

model Opportunity {
  id               String          @id @default(cuid())
  title            String
  organizerId      String          @map("organizer_id")
  organizationId   String          @map("organization_id")
  organizationName String?         @map("organization_name")
  location         String?
  geoLat           Decimal?        @map("geo_lat") @db.Decimal(10, 7)
  geoLng           Decimal?        @map("geo_lng") @db.Decimal(10, 7)
  date             String
  type             OpportunityType
  description      String
  imageUrl         String?         @map("image_url")
  category         String
  spotsTotal       Int             @map("spots_total")
  spotsFilled      Int             @default(0) @map("spots_filled")
  tags             String[]        @default([])
  createdAt        DateTime?       @map("created_at")
  updatedAt        DateTime?       @map("updated_at")
  isArchived       Boolean?        @default(false) @map("is_archived")
  archivedAt       DateTime?       @map("archived_at")
  isClosed         Boolean?        @default(false) @map("is_closed")
  closedAt         DateTime?       @map("closed_at")
  isHidden         Boolean?        @default(false) @map("is_hidden")
  hiddenReason     String?         @map("hidden_reason")
  hiddenAt         DateTime?       @map("hidden_at")

  organizer        User            @relation("OpportunityOrganizer", fields: [organizerId], references: [id])
  organization     Organization    @relation(fields: [organizationId], references: [id])
  applications     Application[]
  conversations    Conversation[]
  hourEntries      HourEntry[]
  reviews          Review[]

  @@index([organizerId])
  @@index([organizationId])
  @@index([category, date])
  @@index([isHidden, isClosed, isArchived])
  @@map("opportunities")
}

model Application {
  id             String            @id @default(cuid())
  opportunityId  String            @map("opportunity_id")
  volunteerId    String            @map("volunteer_id")
  status         ApplicationStatus
  appliedDate    DateTime          @map("applied_date")
  method         ApplicationMethod?
  formPayload    Json?             @map("form_payload")
  createdAt      DateTime?        @map("created_at")

  opportunity    Opportunity       @relation(fields: [opportunityId], references: [id], onDelete: Cascade)
  volunteer      User              @relation("ApplicationVolunteer", fields: [volunteerId], references: [id], onDelete: Cascade)
  conversation   Conversation?

  @@unique([opportunityId, volunteerId])
  @@index([opportunityId])
  @@index([volunteerId])
  @@index([status])
  @@map("applications")
}

model Conversation {
  id             String   @id @default(cuid())
  applicationId  String   @unique @map("application_id")
  volunteerId    String   @map("volunteer_id")
  organizerId    String   @map("organizer_id")
  opportunityId  String   @map("opportunity_id")
  createdAt      DateTime @default(now()) @map("created_at")
  updatedAt      DateTime @updatedAt @map("updated_at")

  application    Application @relation(fields: [applicationId], references: [id], onDelete: Cascade)
  volunteer      User        @relation("ConversationVolunteer", fields: [volunteerId], references: [id])
  organizer      User        @relation("ConversationOrganizer", fields: [organizerId], references: [id])
  opportunity    Opportunity @relation(fields: [opportunityId], references: [id])
  reads          ConversationRead[]
  messages       Message[]
  orgAssignment  OrgConversationAssignment?
  orgMeta        OrgConversationMeta?

  @@index([volunteerId])
  @@index([organizerId])
  @@index([opportunityId])
  @@map("conversations")
}

model ConversationRead {
  conversationId String   @map("conversation_id")
  userId         String   @map("user_id")
  readAt         DateTime @map("read_at")

  conversation   Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)
  user           User         @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([conversationId, userId])
  @@map("conversation_reads")
}

model Message {
  id             String   @id @default(cuid())
  conversationId String   @map("conversation_id")
  senderId       String   @map("sender_id")
  text           String
  isSystem       Boolean  @default(false) @map("is_system")
  createdAt      DateTime @default(now()) @map("created_at")

  conversation   Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)
  sender         User         @relation(fields: [senderId], references: [id])
  attachments    Attachment[] @relation("MessageAttachments")

  @@index([conversationId, createdAt])
  @@map("messages")
}

model Attachment {
  id         String         @id @default(cuid())
  entityType String         @map("entity_type")
  entityId   String         @map("entity_id")
  kind       AttachmentKind
  name       String
  mimeType   String         @map("mime_type")
  size       Int
  url        String
  createdAt  DateTime?      @default(now()) @map("created_at")

  messageId String?         @map("message_id")
  message   Message?       @relation("MessageAttachments", fields: [messageId], references: [id], onDelete: Cascade)

  @@index([entityType, entityId])
  @@index([messageId])
  @@map("attachments")
}

model OrgConversationAssignment {
  id                 String                   @id @default(cuid())
  organizationId     String                   @map("organization_id")
  conversationId     String                   @unique @map("conversation_id")
  assignedToUserId   String?                  @map("assigned_to_user_id")
  assignedByUserId  String                   @map("assigned_by_user_id")
  assignedAt        DateTime                 @map("assigned_at")
  slaDueAt          DateTime?                @map("sla_due_at")
  priority          OrgConversationPriority?

  organization      Organization             @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  conversation      Conversation             @relation(fields: [conversationId], references: [id], onDelete: Cascade)

  @@index([organizationId])
  @@map("org_conversation_assignments")
}

model OrgConversationMeta {
  id                 String                @id @default(cuid())
  organizationId     String                @map("organization_id")
  conversationId     String                @unique @map("conversation_id")
  state              OrgConversationState
  internalNote       String?               @map("internal_note")
  updatedAt          DateTime              @map("updated_at")
  updatedByUserId    String                @map("updated_by_user_id")

  organization       Organization          @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  conversation       Conversation          @relation(fields: [conversationId], references: [id], onDelete: Cascade)
  // optional: updatedBy User @relation(...) if you want to load user

  @@map("org_conversation_meta")
}

model OrgQuickReply {
  id               String       @id @default(cuid())
  organizationId   String       @map("organization_id")
  title            String
  text             String
  createdByUserId  String       @map("created_by_user_id")
  createdAt        DateTime     @map("created_at")

  organization     Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  @@index([organizationId])
  @@map("org_quick_replies")
}

model Review {
  id             String          @id @default(cuid())
  authorId       String          @map("author_id")
  targetId       String          @map("target_id")
  targetType     ReviewTargetType @map("target_type")
  opportunityId  String          @map("opportunity_id")
  rating         Int
  text           String?
  createdAt      DateTime        @map("created_at")

  author         User            @relation("ReviewAuthor", fields: [authorId], references: [id])
  opportunity    Opportunity     @relation(fields: [opportunityId], references: [id])

  @@index([targetId, targetType])
  @@index([opportunityId])
  @@index([authorId])
  @@map("reviews")
}

model OrgVerificationRequest {
  id             String                @id @default(cuid())
  orgUserId      String                @map("org_user_id")
  organizationId String?               @map("organization_id")
  orgName        String                @map("org_name")
  website        String?
  inn            String?
  contactName    String                @map("contact_name")
  contactEmail   String                @map("contact_email")
  contactPhone   String?               @map("contact_phone")
  status         OrgVerificationStatus
  submittedAt    DateTime?             @map("submitted_at")
  updatedAt      DateTime              @map("updated_at")
  reviewerNote   String?               @map("reviewer_note")

  orgUser        User                  @relation("OrgVerificationUser", fields: [orgUserId], references: [id])
  organization   Organization?         @relation(fields: [organizationId], references: [id])

  @@index([orgUserId])
  @@index([status])
  @@map("org_verification_requests")
}

model ModerationReport {
  id                 String                   @id @default(cuid())
  status             ModerationReportStatus
  targetType         ModerationTargetType     @map("target_type")
  targetId           String                   @map("target_id")
  targetLabel        String?                  @map("target_label")
  reason             String
  details            String?
  reporterId         String?                  @map("reporter_id")
  assignedToUserId   String?                  @map("assigned_to_user_id")
  createdAt          DateTime                 @map("created_at")
  updatedAt          DateTime                 @map("updated_at")
  lastActionNote     String?                  @map("last_action_note")

  reporter           User?                    @relation("ModerationReporter", fields: [reporterId], references: [id])
  assignedTo         User?                    @relation("ModerationAssigned", fields: [assignedToUserId], references: [id])
  history            ModerationReportHistoryEntry[]

  @@index([status])
  @@index([targetType])
  @@index([assignedToUserId])
  @@index([createdAt])
  @@map("moderation_reports")
}

model ModerationReportHistoryEntry {
  id         String                   @id @default(cuid())
  reportId   String                   @map("report_id")
  actorId    String                   @map("actor_id")
  actorName  String?                  @map("actor_name")
  action     String
  fromStatus ModerationReportStatus?  @map("from_status")
  toStatus   ModerationReportStatus?   @map("to_status")
  note       String?
  createdAt  DateTime                 @map("created_at")

  report     ModerationReport         @relation(fields: [reportId], references: [id], onDelete: Cascade)
  actor      User                     @relation(fields: [actorId], references: [id])

  @@index([reportId])
  @@map("moderation_report_history")
}

model HourEntry {
  id                String         @id @default(cuid())
  volunteerId       String         @map("volunteer_id")
  opportunityId     String         @map("opportunity_id")
  opportunityTitle  String?        @map("opportunity_title")
  organizerId       String         @map("organizer_id")
  date              DateTime       @db.Date
  hours             Decimal        @db.Decimal(5, 2)
  note             String?
  status            HourEntryStatus
  reviewerNote      String?        @map("reviewer_note")
  createdAt         DateTime       @map("created_at")
  updatedAt         DateTime       @map("updated_at")

  volunteer         User           @relation("HourEntryVolunteer", fields: [volunteerId], references: [id])
  opportunity       Opportunity    @relation(fields: [opportunityId], references: [id])
  organizer         User           @relation("HourEntryOrganizer", fields: [organizerId], references: [id])

  @@index([volunteerId])
  @@index([opportunityId])
  @@index([status])
  @@index([date])
  @@map("hour_entries")
}

model Certificate {
  id          String   @id @default(cuid())
  volunteerId String   @map("volunteer_id")
  issuedAt    DateTime @map("issued_at")
  periodLabel String   @map("period_label")
  hoursTotal  Decimal  @map("hours_total") @db.Decimal(8, 2)
  signedAt    DateTime? @map("signed_at")
  verifiedByUserId String? @map("verified_by_user_id")

  volunteer   User     @relation(fields: [volunteerId], references: [id])

  @@index([volunteerId])
  @@map("certificates")
}

model Notification {
  id        String           @id @default(cuid())
  userId    String           @map("user_id")
  type      NotificationType
  title     String
  body      String?
  link      String?
  read      Boolean          @default(false)
  createdAt DateTime         @map("created_at")

  user      User             @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([userId, read, createdAt])
  @@map("notifications")
}

model AuditEvent {
  id         String   @id @default(cuid())
  actorId    String   @map("actor_id")
  actorRole  UserRole @map("actor_role")
  action     String
  targetType String   @map("target_type")
  targetId   String   @map("target_id")
  details    Json?
  createdAt  DateTime @map("created_at")

  actor      User     @relation(fields: [actorId], references: [id])

  @@index([actorId])
  @@index([targetType, targetId])
  @@index([createdAt])
  @@map("audit_events")
}

model ProductEvent {
  id         String    @id @default(cuid())
  name       String
  actorId    String?   @map("actor_id")
  actorRole  UserRole? @map("actor_role")
  occurredAt DateTime  @map("occurred_at")
  props      Json?

  @@index([name])
  @@index([occurredAt])
  @@index([actorId])
  @@map("product_events")
}

model PlatformSettings {
  id                   String   @id @default(cuid())
  categories           String[] @default([])
  maxFilesPerUpload    Int      @map("max_files_per_upload")
  maxUploadSizeBytes   Int      @map("max_upload_size_bytes")
  allowedMimeTypes     String[] @map("allowed_mime_types")
  moderationSettings   Json?    @map("moderation_settings")
  updatedAt            DateTime @updatedAt @map("updated_at")

  @@map("platform_settings")
}
```

Примечания по схеме:

- Для полиморфных вложений (application_form, org_verification, hour_entry) можно оставить `entity_type` + `entity_id` без FK, либо добавить отдельные таблицы `application_attachments`, `hour_entry_attachments` и т.д. Выше в `Attachment` оставлен опциональный `messageId` для сообщений; остальное — по `entity_type`/`entity_id`.
- `ConversationRead` и `OrgConversationMeta` в Prisma требуют явной связи с User (updatedByUserId); при необходимости добавь relation в User.
- Миграции: `npx prisma migrate dev`.

---

## 3. API structure

Текущий фронт дергает **RPC-style**: `POST /api/<methodName>`, body = один объект запроса. Для production можно сохранить этот контракт (обратная совместимость) и внутри маршрутизировать по модулям, либо ввести **REST** и на фронте дергать REST, а контракты оставить теми же по форме ответа.

### Вариант A: сохранить RPC (минимальные изменения фронта)

- Один префикс: `POST /api/:action`.
- `RpcApiController` или тонкий `ApiGatewayController` парсит `action`, валидирует тело (Zod/DTO), вызывает нужный сервис, возвращает результат в формате контрактов.
- Плюс: фронт почти не меняется. Минус: один большой контроллер или роутер; сложнее кэшировать по ресурсам.

### Вариант B: REST + маппинг ответов под контракты

| Resource | Endpoints | Соответствие контракту |
|----------|-----------|-------------------------|
| Auth | POST /auth/register, /auth/login, /auth/refresh, /auth/forgot-password, /auth/reset-password | — |
| Users | GET/PATCH /users/me, GET /users/:id | updateMe → PATCH /users/me |
| Opportunities | GET /opportunities (query), GET /opportunities/:id, POST /opportunities, PATCH /opportunities/:id | listOpportunities, createOpportunity, updateOpportunity |
| Applications | POST /opportunities/:id/apply, POST /applications/:id/cancel, PATCH /applications/:id/status, GET /applications (query) | applyToOpportunity, cancelApplication, updateApplicationStatus, listApplications |
| Conversations | GET /conversations (query), GET /conversations/:id | listConversations |
| Messages | POST /conversations/:id/messages, GET /conversations/:id/messages | sendMessage + list в одном ресурсе |
| Notifications | GET /notifications, PATCH /notifications/:id/read | — |
| Files | POST /files/presigned-url, POST /files/confirm | — |
| Organizations | GET/POST/PATCH /organizations, org/members, org/invites, POST /org/invites/accept | createOrgInvite, revokeOrgInvite, acceptOrgInvite |
| Hours | POST /hours, PATCH /hours/:id/status, GET /hours (query) | addHourEntry, setHourEntryStatus |
| Certificates | POST /certificates/generate, GET /certificates | generateCertificate |
| Moderation | GET /moderation/reports, PATCH /moderation/reports/:id | setModerationStatus |
| Admin | PATCH /admin/users/:id/role, PATCH /admin/users/:id/status, PATCH /admin/opportunities/:id/visibility, GET/PATCH /admin/settings, GET /admin/audit, GET /admin/analytics | setUserRole, setUserStatus, setOpportunityVisibility, updatePlatformSettings, listAuditEvents, listProductEvents |
| Org verification | POST /org-verification, PATCH /org-verification/:id/status | submitOrgVerification, setOrgVerificationStatus |
| Org inbox | PATCH /org/conversations/:id/meta, PATCH /org/conversations/:id/assignment | updateOrgConversationMeta |
| Analytics | POST /events/track, GET /events | trackEvent, listProductEvents |

Ответы всех эндпоинтов приводятся к формату из `api/contracts.ts` (например, `{ application, conversation }`, `{ items, nextCursor, total }`), чтобы фронт не ломался.

### Рекомендация

- **Краткосрочно:** Вариант A (RPC) — быстрее запуск, фронт без изменений.
- **Долгосрочно:** постепенный переход на REST (Вариант B), единый формат ошибок (ApiError-like: `code`, `message`), версионирование при необходимости через префикс `/v1/`.

---

## 4. Auth architecture

- **Регистрация:** POST /auth/register → bcrypt hash пароля, создание User (role VOLUNTEER/ORGANIZER), при желании email verification (токен в Redis или БД с TTL).
- **Вход:** POST /auth/login (email + password) → проверка пароля, проверка User.status (ACTIVE/SUSPENDED/DELETED); при SUSPENDED/DELETED — 403 с кодом.
- **Токены:**
  - **Access:** JWT, short-lived (15–60 min), в payload: userId, role, status (или только userId и брать role/status из БД при необходимости).
  - **Refresh:** случайный токен (crypto.randomBytes), хранится в таблице `refresh_tokens` (userId, token, expiresAt). Срок жизни 7–30 дней.
- **Хранение refresh в Redis (опционально):** ключ `refresh:{token}` → userId, TTL = срок жизни. При logout — удалить ключ; при refresh — проверить наличие, выдать новую пару access+refresh и инвалидировать старый refresh (rotate).
- **Запросы:** заголовок `Authorization: Bearer <access_token>`. Guard извлекает JWT, верифицирует, кладёт user в request. Для методов с `currentUser` в контракте — user обязателен; для публичных — OptionalJwtGuard.
- **Сброс пароля:** POST /auth/forgot-password (email) → генерация токена, сохранение в Redis или отдельной таблице (token, email, expiresAt), отправка письма (очередь). POST /auth/reset-password (token, newPassword) → проверка токена, обновление passwordHash, инвалидация токена.
- **Масштабирование:** stateless JWT + Redis для refresh; при 1M пользователей — Redis cluster или отдельный хранилищ для refresh; rate limit на login/register по IP и по email (Redis counter).

---

## 5. Notification architecture

- **Создание:** сервисы (Applications, Messages, Moderation и т.д.) вызывают `NotificationsService.create({ userId, type, title, body?, link? })`. Запись пишется в БД (таблица `notifications`).
- **Доставка в реальном времени:** при создании уведомления — эмит в WebSocket. У каждого пользователя подписка на канал `user:{userId}`. NotificationsGateway при подключении подписывает сокет на этот канал; при create — рассылка в канал (на одном инстансе — in-memory; при нескольких инстансах — Redis Pub/Sub: публикация в `notifications:{userId}`, подписчик на каждом инстансе шлёт в сокеты этого userId).
- **Список и прочтение:** GET /notifications (cursor), PATCH /notifications/:id/read или PATCH /notifications/read-all. Чтение — обновление поля `read` в БД.
- **Email/push (опционально):** очередь (BullMQ с Redis). Worker забирает задачу (например, `notification.email`), проверяет настройки пользователя (settings.notifications.email), отправляет письмо. Аналогично для push (FCM) — отдельная очередь.
- **Масштабирование:** индексы по (userId, read, createdAt); партиционирование таблицы по userId при росте; Redis Pub/Sub для мульти-инстанс WS.

---

## 6. Chat architecture

- **Модель:** один Conversation на одну Application; участники — volunteer и organizer (и организационные роли через org_assignment).
- **WebSocket:** один Gateway (ChatGateway). При подключении — аутентификация (query token или первый message с access_token). После верификации JWT — привязка socket к userId.
- **Комнаты:** комната = `conversation:{conversationId}`. Участники (volunteerId, organizerId) при открытии чата делают `socket.join(roomId)`. Отправка сообщения: REST API POST /conversations/:id/messages (или RPC sendMessage). Сервер сохраняет Message в БД, затем эмитит в комнату событие `message:new` (payload: message). Все подключённые к этой комнате получают сообщение.
- **Typing:** клиент шлёт по WS событие `typing` (conversationId). Сервер ретранслирует в комнату `typing` (userId, conversationId). Таймаут на стороне клиента (3–5 сек без повторной отправки = «перестал печатать»).
- **Read receipts:** при открытии чата или прокрутке до конца — PATCH /conversations/:id/read (обновляет conversation_reads.readAt). Опционально по WS можно слать `read` в комнату.
- **Масштабирование (несколько инстансов):** Redis Adapter для Socket.IO или аналог (например, @nestjs/websockets + redis pub/sub). Публикация `message:new` в Redis канал `chat:conversation:{id}`; каждый инстанс подписан и шлёт в свои сокеты в этой комнате. Sticky session по connection (по одному и тому же conversation пользователь обычно на одном инстансе) уменьшает необходимость кросс-инстанс рассылки, но adapter даёт консистентность.

---

## 7. File upload architecture

- **Поток:** клиент просит у бекенда «место для загрузки» → бекенд генерирует presigned URL (S3 PutObject) с ограничением по размеру и MIME (из platform_settings). Клиент загружает файл напрямую в S3 по этому URL. После успешной загрузки клиент вызывает бекенд «подтвердить вложение» (entity_type, entity_id, key, size, mimeType, name) → бекенд создаёт запись в `attachments` с url = постоянный URL (или тот же presigned path, который отдаётся через CDN).
- **Эндпоинты:**
  - POST /files/presigned-url: body `{ entityType, entityId, kind, name, mimeType, size }`. Проверка лимитов (maxFilesPerUpload, maxUploadSizeBytes, allowedMimeTypes). Генерация key = `{entityType}/{entityId}/{cuid()}.{ext}`. Ответ: `{ uploadUrl, key, expiresIn }`.
  - POST /files/confirm: body `{ key, entityType, entityId, kind, name, mimeType, size }`. Проверка прав на entity (например, сообщение или заявка принадлежат пользователю). Запись в БД, возврат attachment (id, url, …). URL для чтения — либо публичный путь S3, либо подписанный GET, либо через CDN.
- **Безопасность:** валидация MIME и размера на бекенде до выдачи presigned URL; в S3 bucket policy — запрет публичного списка; CORS только с домена фронта. При необходимости вирус-сканирование (Lambda/S3 trigger) — позже.
- **Масштабирование:** S3 и так масштабируется; бекенд только выдаёт URL и пишет метаданные; при 1M пользователей — достаточно одного bucket с префиксами по entity_type/дате при желании.

---

## 8. Scaling strategy (до 1M пользователей)

| Компонент | Стратегия |
|-----------|-----------|
| **App (NestJS)** | Stateless. Горизонтальное масштабирование за load balancer (несколько инстансов). Сессия/контекст только в JWT и Redis. |
| **PostgreSQL** | Primary + read replicas. Чтение (list opportunities, list conversations, список уведомлений) — с реплик. Запись (create application, send message, create notification) — в primary. Connection pooling (PgBouncer или Prisma pool). При росте — партиционирование тяжёлых таблиц (например audit_events, product_events, notifications по времени или userId). |
| **Prisma** | Один PrismaService на инстанс, connection pool в разумных пределах (например 10–20 на инстанс). Миграции только с одной точки. |
| **Redis** | Сессии/refresh tokens (если храним в Redis), rate limit, кэш (опционально: горячие справочники — platform_settings, категории). При росте — Redis Cluster или managed (ElastiCache). Pub/Sub для WS и уведомлений — тот же Redis. |
| **WebSocket** | Redis Adapter: все инстансы подписаны на одни и те же каналы (user:{id}, conversation:{id}). Sticky session (по cookie или connection id) уменьшает пересылки. |
| **S3** | Один bucket; префиксы по типу и дате. CDN (CloudFront или аналог) перед S3 для отдачи файлов. |
| **Очереди** | BullMQ (Redis). Очереди: email, push, тяжёлые задачи (генерация отчёта, экспорт). Воркеры можно вынести в отдельные процессы/контейнеры. |
| **Мониторинг** | Health checks (DB, Redis), метрики (latency, error rate, активные WS), алерты. Логирование структурированное (JSON); при необходимости трейсинг (trace id по запросу). |

Итог: архитектура production-grade и готова масштабироваться до 1M пользователей при добавлении реплик БД, нескольких инстансов приложения, Redis (и при необходимости Redis Cluster), очередей и CDN перед S3.

---

## Примечания по Prisma

- В `Attachment` для полиморфных вложений (application_form, org_verification, hour_entry) используются только `entityType` и `entityId` без FK; для сообщений — опциональный `messageId` с FK на `Message`. При необходимости можно ввести отдельные таблицы под каждый entity_type.
- Связи вроде `OrgConversationMeta.updatedByUserId` → User при желании добавляются как relation для удобной подгрузки; для работы API не обязательны.
- После первой миграции проверь индексы под тяжёлые запросы (listOpportunities, listConversations, listNotifications) и при необходимости добавь составные индексы вручную.
