# Volunex — архитектура API

## Выбор API: REST и legacy RPC

**Мы используем REST** как основной способ взаимодействия фронта с бэкендом. Эндпоинты auth, users, organizations, opportunities, applications, conversations, messages, hours, org-verification, moderation, admin, audit, export, health, analytics — это REST (контроллеры в `backend/src/modules/*/`).

**RPC-контроллер** (`backend/src/modules/rpc-api.controller.ts`, префикс `POST /api/<methodName>`) обрабатывает только **legacy-вызовы** до завершения миграции фронта на прямые REST-запросы. Дубликаты RPC ↔ REST:

| RPC-метод | REST-эквивалент | Примечание |
|-----------|------------------|------------|
| listOpportunities | GET /opportunities | Query: q, category, type, organizerId, limit, cursor |
| createOpportunity | POST /opportunities | Body: CreateOpportunityDto |
| updateOpportunity | PATCH /opportunities/:id | Body: UpdateOpportunityDto |
| updateMe | PATCH /users/me | Body: UpdateMeDto |
| listRecommendations | (нет REST) | Пока только RPC |
| createOrgInvite | POST /organizations/:id/invites | |
| revokeOrgInvite | POST /organizations/invites/:inviteId/revoke | |
| acceptOrgInvite | POST /organizations/invites/accept | Body: { token } |
| applyToOpportunity | POST /applications/opportunities/:opportunityId/apply | |
| cancelApplication | POST /applications/:id/cancel | |
| updateApplicationStatus | PATCH /applications/:id/status | |
| listApplications | GET /applications | Query: volunteerId, organizerId, opportunityId, status, limit, cursor |
| listConversations | GET /conversations | Query: volunteerId, organizerId, opportunityId, limit, cursor |
| sendMessage | POST /conversations/:id/messages | Body: { text, attachments? } |
| updateOrgConversationMeta | PATCH /:orgId/conversations/:conversationId/meta | |
| addHourEntry | POST /hours | Body: AddHourEntryDto |
| setHourEntryStatus | PATCH /hours/:id/status | |
| submitOrgVerification | POST /org-verification | |
| setOrgVerificationStatus | PATCH /org-verification/:id/status | |
| setModerationStatus | PATCH /moderation/reports/:id | |
| generateCertificate | POST /hours/generate | Body: { periodLabel } |
| listAuditEvents | GET /audit | Query: actorId, targetType, targetId, limit, cursor |
| trackEvent | POST /analytics/track | |
| setUserRole | PATCH /admin/users/:id/role | |
| setUserStatus | PATCH /admin/users/:id/status | |
| updatePlatformSettings | PATCH /admin/settings | |
| setOpportunityVisibility | PATCH /admin/opportunities/:id/visibility | |
| listProductEvents | GET /analytics/events | |

Фронт (`api/client.ts`) в режиме `http` пока ходит в RPC (`POST /api/<methodName>`). По мере миграции методы будут переключаться на вызов указанных REST-эндпоинтов; соответствующие RPC-методы помечаются как устаревшие и в итоге удаляются.

## ESG / Company (phase 2)

Модели `Company` и поле `User.companyId` в схеме БД зарезервированы под ESG-отчёты (привязка волонтёров к компаниям и экспорт по компании). В сиде и в текущем UI компания не используется. Эндпоинты экспорта (`GET /admin/export/applications`, `GET /admin/export/hours`) включены только при `FEATURE_ESG=true` в `.env`; иначе возвращается 404. В phase 2: включить флаг, завести компании в сиде/админке и использовать в экспорте.

## Остальная архитектура

- См. **docs/CURRENT-STATE.md** — стек, модули бэкенда, маршруты фронта.
- См. **docs/MICROSERVICES-ARCHITECTURE.md** — при необходимости масштабирования.
