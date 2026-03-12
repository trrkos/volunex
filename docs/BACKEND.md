# Backend (NestJS)

Документ описывает стек, модули, авторизацию, guards, полную таблицу REST-эндпоинтов, валидацию, WebSocket-чат, загрузку файлов и меры безопасности.

## Технологический стек

| Технология | Назначение |
|------------|------------|
| NestJS 11 | Фреймворк, модули, DI, guards, pipes |
| Prisma | Доступ к PostgreSQL |
| PostgreSQL | БД |
| Redis (опционально) | Throttling, кеш; при отсутствии REDIS_URL часть функций без Redis |
| JWT (access + refresh) | Авторизация |
| class-validator / class-transformer | Валидация DTO |
| Helmet | HTTP-заголовки безопасности |
| Socket.IO (IoAdapter) | WebSocket для чата |
| Swagger | Документация API по адресу http://localhost:3001/api/docs |

## Модули (кратко)

| Модуль | Назначение | Ключевые эндпоинты |
|--------|------------|---------------------|
| AuthModule | Регистрация, логин, refresh, logout, сброс пароля | POST /auth/register, /login, /refresh, /logout, /request-password-reset, /reset-password |
| UsersModule | Профиль текущего и другого пользователя | GET/PATCH /users/me, GET /users/:id |
| OpportunitiesModule | CRUD возможностей, список с фильтрами | GET/POST /opportunities, GET/PATCH /opportunities/:id |
| ApplicationsModule | Заявки: отклик, отмена, смена статуса, список | POST /opportunities/:id/apply, POST /applications/:id/cancel, PATCH /applications/:id/status, GET /applications |
| ConversationsModule | Диалоги, мета, назначения | GET /conversations, GET /conversations/:id, PATCH .../meta, .../assignment |
| MessagesModule | Сообщения в диалоге, прочитано | GET/POST /conversations/:id/messages, PATCH .../read |
| ReviewsModule | Отзывы, sentiment | POST /reviews, GET /reviews/opportunity/:id, GET .../sentiment |
| OrganizationsModule | Организации, участники, инвайты | GET /organizations/my/members, GET /organizations/:id, .../members, .../invites, POST accept/revoke |
| HoursModule | Учёт часов, статусы, сертификаты | POST/GET /hours, PATCH /hours/:id/status, POST /hours/generate, GET /certificates |
| BadgesModule | Бейджи пользователя | GET /badges/my, /badges/user/:id, POST /badges/mark-seen, GET /badges/new-count |
| NotificationsModule | Уведомления | GET /notifications, PATCH /:id/read, /read-all |
| FilesModule | Presigned URL и подтверждение загрузки (S3) | POST /files/presigned-url, POST /files/confirm |
| OrgVerificationModule | Верификация организаций | POST /org-verification, PATCH /:id/status, GET /org-verification |
| ModerationModule | Жалобы и модерация | GET/POST /moderation/reports, PATCH .../:id, .../assign |
| AdminModule | Пользователи, роли, статусы, настройки, видимость | GET/PATCH /admin/users, .../settings, PATCH /admin/opportunities/:id/visibility |
| AuditModule | Аудит событий | GET /admin/audit |
| AnalyticsModule | События, A/B | GET /admin/analytics/events, GET /analytics/ab-comparison, POST /analytics/track |
| ExportModule | Экспорт (CSV) | GET /admin/export/applications, /admin/export/hours (FEATURE_ESG) |
| HealthModule | Состояние сервиса и зависимостей | GET /health |
| ChatModule | WebSocket чат | Socket.IO (ChatGateway) |
| RecommendationsModule | Обращение к ML для рекомендаций | Внутри сервисов, не отдельный контроллер |
| PrismaModule, RedisModule, MlModule, MailModule, BootstrapModule | Инфраструктура и утилиты | — |

## Auth flow

1. **Регистрация:** `POST /auth/register` (email, name, password, role?) → `{ user, accessToken, refreshToken, expiresIn }`.
2. **Логин:** `POST /auth/login` (email, password) → то же.
3. **Access token** передаётся в заголовке `Authorization: Bearer <accessToken>`.
4. **Обновление токенов:** `POST /auth/refresh` с телом `{ refreshToken }` → новая пара токенов.
5. **Выход:** `POST /auth/logout` с JWT → инвалидация refresh-токена на сервере.

Пароль хранится в виде хеша (bcrypt). Refresh-токен хранится в БД (или в Redis при наличии); при logout запись инвалидируется.

## Guards и декораторы

| Элемент | Назначение |
|---------|------------|
| JwtAuthGuard | Требует валидный JWT; иначе 401 |
| OptionalJwtGuard | JWT опционален: если есть — подставляет user, если нет — запрос всё равно проходит (для публичных страниц с «личным» контентом при логине) |
| RolesGuard | Проверяет роль пользователя (используется вместе с @Roles()) |
| @CurrentUser() | Извлекает user из request (после JWT) |
| @Roles('ADMIN', 'MODERATOR') | Доступ только указанным ролям |

## REST-эндпоинты (полная таблица)

Префикс не указан — все пути относительно корня. JWT: заголовок `Authorization: Bearer <token>`. Ответы — JSON.

| Метод | Путь | Контроллер | Query/Body | Ответ | Доступ |
|-------|------|------------|------------|--------|--------|
| POST | /auth/register | auth | Body: email, name, password, role? | { user, accessToken, refreshToken, expiresIn } | Публично |
| POST | /auth/login | auth | Body: email, password | То же | Публично |
| POST | /auth/refresh | auth | Body: refreshToken | То же | Публично |
| POST | /auth/logout | auth | — | 200 | JWT |
| POST | /auth/request-password-reset | auth | Body: email | { sent } | Публично |
| POST | /auth/reset-password | auth | Body: token, newPassword | 200 | Публично |
| GET | /users/me | users | — | User | JWT |
| PATCH | /users/me | users | Body: name?, bio?, city?, ... | User | JWT |
| GET | /users/:id | users | — | User | OptionalJwt |
| GET | /opportunities | opportunities | q?, category?, type?, organizerId?, limit?, cursor? | { items, nextCursor?, total? } | OptionalJwt |
| GET | /opportunities/:id | opportunities | — | Opportunity | OptionalJwt |
| POST | /opportunities | opportunities | Body: CreateOpportunityDto | Opportunity | JWT, ORGANIZER |
| PATCH | /opportunities/:id | opportunities | Body: UpdateOpportunityDto | Opportunity | JWT (автор или админ) |
| POST | /opportunities/:opportunityId/apply | applications | Body: method?, form? | Application + Conversation? | JWT |
| POST | /applications/:id/cancel | applications | — | 200 | JWT |
| PATCH | /applications/:id/status | applications | Body: status | Application | JWT (организатор) |
| GET | /applications | applications | volunteerId?, organizerId?, opportunityId?, status?, limit?, cursor? | { items, nextCursor? } | JWT |
| GET | /conversations | conversations | volunteerId?, organizerId?, opportunityId?, limit?, cursor? | { items, nextCursor? } | JWT |
| GET | /conversations/:id | conversations | — | Conversation + messages? | JWT |
| POST | /conversations/:id/messages | messages | Body: text, attachments? | Message | JWT |
| GET | /conversations/:id/messages | messages | cursor?, limit? | { items, nextCursor? } | JWT |
| PATCH | /conversations/:id/read | messages | — | 200 | JWT |
| PATCH | /organizations/:orgId/conversations/:conversationId/meta | conversations | Body: state?, internalNote? | 200 | JWT |
| PATCH | /organizations/:orgId/conversations/:conversationId/assignment | conversations | Body: assignedToUserId?, priority? | 200 | JWT |
| POST | /reviews | reviews | Body: opportunityId, rating, text? | Review | JWT, VOLUNTEER |
| GET | /reviews/opportunity/:opportunityId | reviews | — | Review[] | JWT |
| GET | /reviews/opportunity/:opportunityId/sentiment | reviews | — | OpportunitySentiment | JWT |
| GET | /organizations/my/members | organizations | — | OrgMember[] | JWT |
| GET | /organizations/:id | organizations | — | Organization | JWT |
| GET | /organizations/:id/members | organizations | — | OrgMember[] | JWT |
| GET | /organizations/:id/invites | organizations | — | OrgInvite[] | JWT |
| POST | /organizations/:id/invites | organizations | Body: email, role | OrgInvite | JWT |
| POST | /organizations/invites/accept | organizations | Body: token | 200 | JWT |
| POST | /organizations/invites/:inviteId/revoke | organizations | — | 200 | JWT |
| POST | /hours | hours | Body: opportunityId, date, hours, note? | HourEntry | JWT |
| PATCH | /hours/:id/status | hours | Body: status, reviewerNote? | HourEntry | JWT |
| GET | /hours | hours | volunteerId?, opportunityId?, ... | HourEntry[] | JWT |
| POST | /hours/generate | hours | Body: periodLabel | Certificate | JWT (VOLUNTEER) |
| GET | /certificates | hours (certificates) | — | Certificate[] | JWT |
| GET | /badges/my | badges | — | BadgeItem[] | JWT |
| GET | /badges/user/:userId | badges | — | BadgeItem[] | JWT |
| POST | /badges/mark-seen | badges | — | 200 | JWT |
| GET | /badges/new-count | badges | — | { count } | JWT |
| GET | /notifications | notifications | limit?, cursor? | { items, nextCursor? } | JWT |
| PATCH | /notifications/:id/read | notifications | — | 200 | JWT |
| PATCH | /notifications/read-all | notifications | — | 200 | JWT |
| POST | /files/presigned-url | files | Body: entityType, entityId, filename, mimeType, size | { url, key } | JWT |
| POST | /files/confirm | files | Body: key, entityType, entityId, ... | Attachment | JWT |
| POST | /org-verification | org-verification | Body: orgName, contactName, ... | OrgVerificationRequest | JWT, ORGANIZER |
| PATCH | /org-verification/:id/status | org-verification | Body: status, reviewerNote? | 200 | JWT, ADMIN |
| GET | /org-verification | org-verification | — | OrgVerificationRequest[] | JWT |
| GET | /moderation/reports | moderation | status?, ... | ModerationReport[] | JWT, MODERATOR/ADMIN |
| PATCH | /moderation/reports/:id | moderation | Body: status, note? | ModerationReport | JWT |
| PATCH | /moderation/reports/:id/assign | moderation | Body: assignedToUserId? | 200 | JWT |
| POST | /moderation/reports | moderation | Body: targetType, targetId, ... | ModerationReport | JWT |
| GET | /admin/users | admin | query | User[] | JWT, ADMIN |
| PATCH | /admin/users/:id/role | admin | Body: role | User | JWT, ADMIN |
| PATCH | /admin/users/:id/status | admin | Body: status | User | JWT, ADMIN |
| GET | /admin/settings | admin | — | PlatformSettings | JWT, ADMIN |
| PATCH | /admin/settings | admin | Body: settings | 200 | JWT, ADMIN |
| PATCH | /admin/opportunities/:id/visibility | admin | Body: hidden, reason? | 200 | JWT, ADMIN |
| GET | /admin/audit | audit | actorId?, targetType?, limit?, cursor? | { items } | JWT, ADMIN |
| GET | /admin/analytics/events | analytics | name?, actorId?, limit?, cursor? | { items } | JWT, ADMIN |
| GET | /analytics/ab-comparison | analytics | volunteerId? | GetAbComparisonResult | JWT |
| POST | /analytics/track | analytics | Body: name, occurredAt?, props? | 200 | JWT или публично |
| GET | /admin/export/applications | export | query (FEATURE_ESG) | CSV | JWT, ADMIN |
| GET | /admin/export/hours | export | query (FEATURE_ESG) | CSV | JWT, ADMIN |
| GET | /health | health | — | HealthResult | Публично |

Точные DTO — в модулях (dto/*.ts).

## Валидация и обработка ошибок

- **ValidationPipe** глобально: `whitelist: true`, `transform: true` — лишние поля отбрасываются, типы приводятся.
- **HttpExceptionFilter** глобально: любой exception превращается в JSON `{ message, code, statusCode }`. Коды: VALIDATION, UNAUTHORIZED, FORBIDDEN, NOT_FOUND, CONFLICT, UNKNOWN.

## WebSocket (чат и уведомления)

- **Чат:** ChatModule, ChatGateway (namespace /chat). Комнаты по conversationId; события: join, typing (клиент→сервер), message:new, typing (сервер→клиент).
- **Уведомления:** NotificationsGateway (namespace /notifications), комната user:userId, событие notification:new.
- Подробно: подключение, форматы payload, цепочка создания сообщения/уведомления — в [WEBSOCKET.md](WEBSOCKET.md). Для масштабирования нескольких инстансов — Redis adapter (если Redis включён).

## Загрузка файлов (S3 presigned)

1. Клиент: `POST /files/presigned-url` с entityType, entityId, filename, mimeType, size → в ответе `{ url, key }`.
2. Клиент загружает файл по `url` (PUT).
3. Клиент: `POST /files/confirm` с key, entityType, entityId и при необходимости messageId → создаётся запись Attachment.

Конфигурация S3 — переменные окружения в backend (bucket, region, ключи).

## Меры безопасности

| Мера | Описание |
|------|----------|
| Пароль | MinLength 8, минимум одна заглавная буква и одна цифра (class-validator). |
| CORS | В production не допускается wildcard: задаётся явный CORS_ORIGIN; при `*` или пустом в prod в лог пишется предупреждение. |
| Rate limiting | Throttler: 5 req/min на auth-маршруты, 10 req/min глобально; работает и без Redis (in-memory). |
| FEATURE_ESG | Экспорт (export) и часть фич завязаны на типобезопасный флаг FEATURE_ESG. |
| 5xx логирование | Тело запроса в лог при 5xx санитизируется (пароли, токены подменяются на [REDACTED]). |

## Swagger

Интерактивная документация API: **http://localhost:3001/api/docs**. Поддержка Bearer JWT (access-token).
