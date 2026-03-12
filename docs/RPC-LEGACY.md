# RPC (legacy) — полный список и соответствие REST

Документ содержит полный список RPC-методов (POST /api/<methodName>), тело запроса, ответ, права доступа и соответствие REST-эндпоинтам. Все RPC помечены как **deprecated**; новый код должен использовать REST. См. [ARCHITECTURE.md](ARCHITECTURE.md) и [BACKEND.md](BACKEND.md).

## Общие правила

- **Базовый путь:** `POST /api/<methodName>` (например POST /api/listOpportunities).
- **Авторизация:** заголовок `Authorization: Bearer <accessToken>`. Исключение: `listOpportunities` — OptionalJwt (можно без токена).
- **Тело:** JSON. Ответ — JSON.
- **Контроллер:** `backend/src/modules/rpc-api.controller.ts`.

## Таблица RPC-методов

| RPC-метод | Body (ключи) | Ответ | Кто может |
|-----------|----------------|--------|-----------|
| listOpportunities | q?, category?, type?, organizerId?, page?: { limit?, cursor? } | { items, nextCursor?, total? } | Любой (JWT опционален) |
| listRecommendations | limit? | { items } | Авторизованный |
| createOpportunity | title, organizationId, organizationName?, location?, date?, type?, description?, imageUrl?, category?, spotsTotal?, tags?, isDraft? | { opportunity } | ORGANIZER |
| updateOpportunity | id, patch: Record<string, unknown> | { opportunity } | Автор или ADMIN |
| updateMe | name?, email?, bio?, city?, phone?, telegram?, skills?, locale?, settings? | { user } | Авторизованный |
| createOrgInvite | organizationId, email, role | { invite, auditEvent } | Авторизованный |
| revokeOrgInvite | inviteId | { invite, auditEvent } | Авторизованный |
| acceptOrgInvite | token | { invite, member, user, auditEvent } | Авторизованный |
| applyToOpportunity | opportunityId, method, form? | { application, conversation? } | Авторизованный |
| cancelApplication | applicationId | результат отмены | Авторизованный |
| updateApplicationStatus | applicationId, status | результат | Организатор заявки |
| listApplications | volunteerId?, organizerId?, opportunityId?, status?, page?: { limit?, cursor? } | { items, nextCursor } | VOLUNTEER (только свои), ORGANIZER/ADMIN |
| listConversations | volunteerId?, organizerId?, opportunityId?, page?: { limit?, cursor? } | { items, nextCursor } | Авторизованный |
| sendMessage | conversationId, senderId, text, attachments? | { message } | Участник диалога |
| updateOrgConversationMeta | organizationId, conversationId, patch: { state?, internalNote? } | результат | Авторизованный (орг) |
| addHourEntry | opportunityId, date, hours, note? | результат | VOLUNTEER |
| setHourEntryStatus | id, status, reviewerNote? | результат | Организатор возможности |
| submitOrgVerification | orgName, website?, inn?, contactName, contactEmail, contactPhone?, organizationId? | результат | ORGANIZER, ADMIN |
| setOrgVerificationStatus | id, status, reviewerNote? | результат | ADMIN |
| setModerationStatus | id, status, note? | результат | MODERATOR, ADMIN |
| generateCertificate | periodLabel, periodStart?, periodEnd? | Certificate | VOLUNTEER |
| listAuditEvents | actorId?, targetType?, targetId?, page?: { limit?, cursor? } | { items, nextCursor? } | ADMIN |
| trackEvent | name, occurredAt?, props? | 200 | Любой (в т.ч. без JWT) |
| setUserRole | userId, role | результат | ADMIN |
| setUserStatus | userId, status | результат | ADMIN |
| updatePlatformSettings | settings: { categories?, maxFilesPerUpload?, maxUploadSizeBytes?, allowedMimeTypes?, moderationSettings? } | результат | ADMIN |
| setOpportunityVisibility | opportunityId, hidden, reason? | результат | ADMIN |
| listProductEvents | name?, actorId?, page?: { limit?, cursor? } | { items, nextCursor? } | ADMIN |

## Соответствие RPC → REST

| RPC-метод | REST-эквивалент | Примечание |
|-----------|------------------|------------|
| listOpportunities | GET /opportunities | Query: q, category, type, organizerId, limit, cursor |
| listRecommendations | Нет отдельного REST | Рекомендации отдаются через сервис; фронт может вызывать бэкенд, который ходит в ML |
| createOpportunity | POST /opportunities | Body: CreateOpportunityDto |
| updateOpportunity | PATCH /opportunities/:id | Body: UpdateOpportunityDto |
| updateMe | PATCH /users/me | Body: поля профиля |
| createOrgInvite | POST /organizations/:id/invites | Body: email, role |
| revokeOrgInvite | POST /organizations/invites/:inviteId/revoke | |
| acceptOrgInvite | POST /organizations/invites/accept | Body: { token } |
| applyToOpportunity | POST /opportunities/:opportunityId/apply | Body: method?, form? |
| cancelApplication | POST /applications/:id/cancel | |
| updateApplicationStatus | PATCH /applications/:id/status | Body: { status } |
| listApplications | GET /applications | Query: volunteerId, organizerId, opportunityId, status, limit, cursor |
| listConversations | GET /conversations | Query: volunteerId, organizerId, opportunityId, limit, cursor |
| sendMessage | POST /conversations/:id/messages | Body: { text, attachments? } |
| updateOrgConversationMeta | PATCH /organizations/:orgId/conversations/:conversationId/meta | Body: state?, internalNote? |
| addHourEntry | POST /hours | Body: opportunityId, date, hours, note? |
| setHourEntryStatus | PATCH /hours/:id/status | Body: status, reviewerNote? |
| submitOrgVerification | POST /org-verification | Body: orgName, contactName, contactEmail, … |
| setOrgVerificationStatus | PATCH /org-verification/:id/status | Body: status, reviewerNote? |
| setModerationStatus | PATCH /moderation/reports/:id | Body: status, note? |
| generateCertificate | POST /hours/generate | Body: { periodLabel } |
| listAuditEvents | GET /admin/audit | Query: actorId, targetType, targetId, limit, cursor |
| trackEvent | POST /analytics/track | Body: name, occurredAt?, props? |
| setUserRole | PATCH /admin/users/:id/role | Body: { role } |
| setUserStatus | PATCH /admin/users/:id/status | Body: { status } |
| updatePlatformSettings | PATCH /admin/settings | Body: settings |
| setOpportunityVisibility | PATCH /admin/opportunities/:id/visibility | Body: hidden, reason? |
| listProductEvents | GET /admin/analytics/events | Query: name?, actorId?, limit?, cursor? |

Вызов с фронта в режиме `VITE_API_MODE=http`: `POST ${VITE_API_BASE_URL}/api/${methodName}` с телом из контракта и заголовком `Authorization: Bearer <accessToken>`.
