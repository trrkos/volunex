# База данных (PostgreSQL + Prisma)

Документ описывает выбор технологий, модели Prisma, ключевые enum'ы, ограничения, миграции и seed.

## Почему PostgreSQL и Prisma

- **PostgreSQL** — надёжная реляционная БД, поддержка JSONB для гибких полей (settings, form_payload, aspects в отзывах).
- **Prisma** — типобезопасный клиент, миграции из кода, один схема-файл (`backend/prisma/schema.prisma`), генерация типов для NestJS.

## Модели (краткий справочник)

| Модель | Ключевые поля | Связи |
|--------|----------------|--------|
| User | id, email, passwordHash, name, role, status, avatar, skills[], locale, impactHours, bio, city, phone, telegram, settings (Json), companyId?, termsAcceptedAt, refreshTokenHash, createdAt, updatedAt | applications, conversations, reviews, organizations (через OrgMember), hourEntries, certificates, notifications, auditEvents |
| Organization | id, name, type?, address?, contactEmail?, contactPhone?, createdAt, updatedAt | members (OrgMember), invites, opportunities, orgVerificationReqs |
| OrgMember | id, organizationId, userId, role (OWNER/MANAGER/...), addedAt, invitedByUserId? | organization, user |
| OrgInvite | id, organizationId, email, role, token, status, createdByUserId, acceptedAt?, acceptedByUserId?, revokedAt? | organization, createdBy, acceptedBy |
| Opportunity | id, title, organizerId, organizationId, organizationName?, location?, geoLat?, geoLng?, date, type, description, imageUrl?, category, spotsTotal, spotsFilled, tags[], isArchived?, isClosed?, isHidden?, hiddenReason?, isDraft?, createdAt, updatedAt | organizer, organization, applications, conversations, hourEntries, reviews |
| Application | id, opportunityId, volunteerId, status, appliedDate, method?, formPayload (Json)?, createdAt | opportunity, volunteer, conversation (1:1) |
| Conversation | id, applicationId, volunteerId, organizerId, opportunityId, createdAt, updatedAt | application, volunteer, organizer, opportunity, reads, messages, orgAssignment, orgMeta |
| Message | id, conversationId, senderId, text, isSystem, createdAt | conversation, sender, attachments |
| Attachment | id, entityType, entityId, kind (image|file), name, mimeType, size, url, messageId? | message |
| Review | id, authorId, targetId, targetType, opportunityId, rating, text?, sentimentLabel?, sentimentScore?, emotions[], aspects (Json)?, analyzedAt?, createdAt, updatedAt | author, opportunity |
| OrgConversationAssignment | id, organizationId, conversationId, assignedToUserId?, assignedByUserId, assignedAt, slaDueAt?, priority? | organization, conversation |
| OrgConversationMeta | id, organizationId, conversationId, state, internalNote?, updatedAt, updatedByUserId | organization, conversation |
| OrgQuickReply | id, organizationId, title, text, createdByUserId, createdAt | organization |
| OrgVerificationRequest | id, orgUserId, organizationId?, orgName, website?, inn?, contactName, contactEmail, contactPhone?, status, submittedAt?, reviewerNote?, updatedAt | orgUser, organization |
| ModerationReport | id, targetType, targetId, reporterId, status, assignedToUserId?, note?, ... | reporter, assignedTo, history |
| HourEntry | id, volunteerId, opportunityId, date, hours, note?, status (PENDING|VERIFIED|REJECTED), reviewerNote?, createdAt, updatedAt | volunteer, opportunity, organizer |
| Certificate | id, volunteerId, periodLabel, issuedAt, hoursTotal, ... | volunteer |
| Notification | id, userId, type, title, body?, link?, read, createdAt | user |
| AuditEvent | id, actorId, action, targetType, targetId, details (Json)?, createdAt | actor |
| ProductEvent | id, name, actorId?, occurredAt, props (Json)? | — |
| Badge | id, name, description?, emoji, color, category | userBadges |
| UserBadge | id, userId, badgeId, earnedAt, seenAt? | user, badge |
| PlatformSettings | id, categories[], maxFilesPerUpload, maxUploadSizeBytes, allowedMimeTypes[], moderationSettings (Json)?, value (Json)?, updatedAt | — |
| RefreshToken | id, userId, token, expiresAt, createdAt | user |
| PasswordResetToken | id, userId, token, expiresAt, createdAt | user |
| Company | id, name, slug, settings?, createdAt, updatedAt (ESG phase 2) | — |

## Ключевые enum'ы

| Enum | Значения |
|------|----------|
| UserRole | GUEST, VOLUNTEER, ORGANIZER, ADMIN, MODERATOR |
| UserStatus | ACTIVE, SUSPENDED, DELETED |
| OrgMemberRole | OWNER, MANAGER, RECRUITER, CONTENT, VIEWER |
| OrgInviteStatus | PENDING, ACCEPTED, REVOKED, EXPIRED |
| OrgConversationPriority | LOW, NORMAL, HIGH |
| OrgConversationState | OPEN, WAITING_VOLUNTEER, NEEDS_REVIEW, DONE |
| OpportunityType | Event, Remote, LongTerm |
| ApplicationStatus | PENDING, APPROVED, REJECTED, COMPLETED |
| ApplicationMethod | ONE_CLICK, FORM |
| ReviewTargetType | USER, ORGANIZATION |
| OrgVerificationStatus | NOT_SUBMITTED, IN_REVIEW, APPROVED, REJECTED |
| ModerationReportStatus | OPEN, IN_REVIEW, RESOLVED, REJECTED |
| ModerationTargetType | USER, OPPORTUNITY, MESSAGE |
| HourEntryStatus | PENDING, VERIFIED, REJECTED |
| NotificationType | APPLICATION_STATUS_CHANGED, NEW_APPLICATION, NEW_MESSAGE, OPPORTUNITY_UPDATE, NEW_MODERATION_REPORT, SYSTEM |
| AttachmentKind | image, file |

## Важные ограничения

- **Application:** `@@unique([opportunityId, volunteerId])` — один отклик волонтёра на возможность.
- **Review:** `@@unique([authorId, opportunityId])` — один отзыв автора на возможность.
- **Conversation:** `applicationId` unique — один диалог на заявку.
- **OrgMember:** `@@unique([organizationId, userId])`.
- **UserBadge:** `@@unique([userId, badgeId])`.
- Внешние ключи с `onDelete: Cascade` где нужно каскадное удаление (например User → Applications).

## Миграции

- **Расположение:** `backend/prisma/migrations/`. Каждая миграция — папка с именем `YYYYMMDDHHMMSS_description` и файлом `migration.sql`.
- **Разработка:** `cd backend && npx prisma migrate dev` — создаёт новую миграцию по изменениям схемы и применяет.
- **Продакшен:** `npx prisma migrate deploy` — только применяет уже существующие миграции (не создаёт новых). Использовать при деплое.
- После изменения `schema.prisma`: `npx prisma generate` — обновить клиент.

Важная миграция для production: `20260312120000_add_platform_settings_value` — добавляет поле `value` в `platform_settings` (настройки весов ML и др.).

## Seed

- **Скрипт:** `backend/prisma/seed.ts` (запуск: `npm run seed` или `npx prisma db seed` из папки backend).
- **Что создаёт:** запись `PlatformSettings` с категориями и настройками модерации (если записей ещё нет); тестовых пользователей (admin, moderator, organizer, volunteer) с фиксированными паролями; при необходимости организации, возможности, заявки, отзывы для демо. Пароли и whitelist описаны в `deploy/WHITELIST.md`.

## Строка подключения и окружение

- **Формат:** `DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public"`.
- **Локально:** обычно `localhost:5432`, база создаётся вручную или через Docker.
- **Docker:** сервис `postgres` в `docker-compose.yml`; `DATABASE_URL` указывает на этот сервис. Для Windows и ручного запуска PostgreSQL см. [docs/DEPLOYMENT.md](DEPLOYMENT.md) и при наличии — `deploy/START-DB.md`.
