# Volunex Backend — пошаговый implementation plan

Каждый шаг рассчитан на реализацию за **один prompt** в Cursor. Порядок — по зависимостям (инфра → домены → интеграции).

**Ссылки:** архитектура — `docs/backend-architecture.md`; схема БД — `docs/database-schema-full.md`; контракты — `api/contracts.ts`.

---

## Step 1 — Project init & base setup

**Цель:** Чистая NestJS-структура, конфиг, глобальные pipe/filter, health, папки под модули.

**Задачи:**
- Убедиться, что в `backend/` есть NestJS 11, `@nestjs/config`, TypeScript, скрипты `dev`/`build`/`start`.
- Добавить зависимости: `class-validator`, `class-transformer`, `@nestjs/swagger` (опционально), `helmet`.
- Создать структуру папок: `src/common/`, `src/config/`, `src/modules/` (подмодули — пустые папки или заглушки).
- Настроить **ConfigModule** с валидацией env (Joi или `class-validator`): `PORT`, `NODE_ENV`, `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_TTL`, `JWT_REFRESH_TTL`; при отсутствии обязательных — падать при старте.
- Добавить глобально: `ValidationPipe` (whitelist, transform), общий **HttpExceptionFilter**, возвращающий тело в формате `{ message, code, statusCode }` (совместимо с фронтовым ApiError).
- Реализовать **HealthController**: `GET /health` → проверка что приложение запущено; позже сюда добавятся DB/Redis.
- Подключить CORS из конфига (origin из env), helmet (базовые заголовки).
- Обновить `main.ts`: bootstrap с pipe/filter, порт из ConfigService.

**Результат:** Запуск `npm run dev` поднимает приложение; `GET /health` возвращает 200; запрос с невалидным телом возвращает единообразную ошибку.

**Файлы:** `src/main.ts`, `src/app.module.ts`, `src/config/env.schema.ts` (или validation schema), `src/common/filters/http-exception.filter.ts`, `src/common/pipes/`, `src/modules/health/health.controller.ts`, `.env.example` с перечислением переменных.

---

## Step 2 — Prisma schema & PrismaModule

**Цель:** Полная схема БД в Prisma, первая миграция, PrismaService в Nest.

**Задачи:**
- Перенести в `backend/prisma/schema.prisma` полную схему из `docs/backend-architecture.md` (все enum’ы и модели: User, RefreshToken, Organization, OrgMember, OrgInvite, Opportunity, Application, Conversation, ConversationRead, Message, Attachment, OrgConversationAssignment, OrgConversationMeta, OrgQuickReply, Review, OrgVerificationRequest, ModerationReport, ModerationReportHistoryEntry, HourEntry, Certificate, Notification, AuditEvent, ProductEvent, PlatformSettings).
- Использовать `@default(cuid())` для id; даты — `@map("created_at")` и т.д.; индексы как в архитектуре.
- Выполнить `npx prisma migrate dev --name init` (при наличии существующей БД — аккуратно с миграциями).
- Создать **PrismaModule** (global): провайдер PrismaService, в `onModuleInit` — `$connect()`, в `onModuleDestroy` — `$disconnect()`. Экспорт PrismaService.
- Добавить в HealthController проверку БД: `prisma.$queryRaw\`SELECT 1\``; при ошибке — health 503.

**Результат:** Миграция применена; при старте приложения Prisma подключается к БД; `/health` при падении БД возвращает 503.

**Файлы:** `prisma/schema.prisma`, `prisma/migrations/...`, `src/modules/prisma/prisma.service.ts`, `src/modules/prisma/prisma.module.ts`, обновление `app.module.ts` и `health.controller.ts`.

---

## Step 3 — Common: guards, decorators, DTOs base

**Цель:** Инфраструктура для auth и RBAC: JWT-стратегии не подключаем, но готовим слоты и общие штуки.

**Задачи:**
- Установить `@nestjs/jwt`, `@nestjs/passport`, `passport`, `passport-jwt`, `bcrypt`, `@types/bcrypt`, `@types/passport-jwt`.
- Создать декоратор **@CurrentUser()**: извлекает `user` из `request.user` (объект с `id`, `email`, `role`, `status`).
- Создать декоратор **@Roles(...roles)**: метаданные для проверки роли.
- Создать **JwtAuthGuard**: использует Passport JWT strategy; при невалидном/отсутствующем токене — 401 с кодом `UNAUTHORIZED`.
- Создать **RolesGuard**: после JwtAuthGuard проверяет, что `user.role` входит в список из `@Roles()`. Иначе 403 `FORBIDDEN`.
- Создать **OptionalJwtGuard**: тот же JWT strategy, но при отсутствии токена не выбрасывает ошибку, а оставляет `request.user = null`.
- Базовый **ApiError** (или использование встроенного Nest exception) с полем `code` (VALIDATION, UNAUTHORIZED, FORBIDDEN, NOT_FOUND, CONFLICT, etc.) и единообразным форматом в HttpExceptionFilter.
- Общая база для DTO: папка `src/common/dto/` с примерами (pagination: `limit`, `cursor`); при необходимости — базовый класс с общими полями.

**Результат:** Guards и декораторы готовы к использованию в контроллерах; JWT strategy будет получать payload из AuthModule (Step 4). Пока можно заменить стратегию на заглушку, чтобы не падать при старте.

**Файлы:** `src/common/decorators/current-user.decorator.ts`, `src/common/decorators/roles.decorator.ts`, `src/common/guards/jwt-auth.guard.ts`, `src/common/guards/roles.guard.ts`, `src/common/guards/optional-jwt.guard.ts`, `src/common/errors/api-error.ts` (или использование Nest HttpException + filter), обновление `http-exception.filter.ts` под `code`.

---

## Step 4 — Auth module (register, login, JWT access + refresh)

**Цель:** Регистрация, вход, выдача access и refresh токенов; хранение refresh в БД.

**Задачи:**
- Создать **AuthModule**. Зависимости: ConfigModule, PrismaModule, JwtModule.register (access secret, signOptions expiresIn). Регистрация PassportModule.
- **AuthService:**  
  - `register(dto)`: проверка уникальности email, bcrypt hash пароля, создание User (role из dto), создание записи RefreshToken (token = random, expiresAt = now + 7d), возврат `{ user, accessToken, refreshToken, expiresIn }`.  
  - `login(dto)`: поиск user по email, проверка пароля, проверка status === ACTIVE (иначе 403), выдача новой пары access + refresh (старые refresh можно не инвалидировать в этом шаге).  
  - `refresh(refreshToken)`: поиск RefreshToken по token, проверка expiresAt, поиск User; при успехе — новая пара access + refresh, старый refresh удалить (rotate).
- **JWT payload:** `{ sub: userId, email, role, status }`. Стратегия JwtStrategy в AuthModule извлекает user по `sub` из БД (или из payload, если не хотите лишний запрос — тогда при смене role/status нужна перелогин).
- **AuthController:**  
  - `POST /auth/register` (RegisterDto: email, password, name, role), `POST /auth/login` (LoginDto: email, password), `POST /auth/refresh` (RefreshDto: refreshToken).  
  - Ответы в формате, удобном для фронта (user без passwordHash, accessToken, refreshToken, expiresIn).
- DTO с class-validator (email, password min length, role enum).
- При регистрации/логине не возвращать `passwordHash` в user; маппинг в ответ — только безопасные поля User.

**Результат:** Регистрация и вход работают; фронт может сохранять accessToken и refreshToken; запросы к защищённым эндпоинтам будут использовать accessToken в заголовке (следующие шаги).

**Файлы:** `src/modules/auth/auth.module.ts`, `src/modules/auth/auth.service.ts`, `src/modules/auth/auth.controller.ts`, `src/modules/auth/dto/register.dto.ts`, `src/modules/auth/dto/login.dto.ts`, `src/modules/auth/dto/refresh.dto.ts`, `src/modules/auth/strategies/jwt.strategy.ts`, обновление Prisma (RefreshToken уже в схеме).

---

## Step 5 — Users module (me, updateMe, get by id)

**Цель:** Профиль текущего пользователя и публичный профиль по id.

**Задачи:**
- Создать **UsersModule**. Зависимости: PrismaModule.
- **UsersService:**  
  - `findById(id)`: вернуть user по id без passwordHash; для публичного профиля — учитывать settings.profile.isPublic (если нужно скрывать часть полей).  
  - `updateMe(userId, dto)`: обновление полей name, bio, city, phone, telegram, skills, locale, settings; не давать менять email/role/status через этот метод.
- **UsersController:**  
  - `GET /users/me` — JwtAuthGuard, вернуть текущего user (без passwordHash).  
  - `PATCH /users/me` — JwtAuthGuard, UpdateMeDto, вызов updateMe.  
  - `GET /users/:id` — OptionalJwtGuard; для публичного профиля вернуть только разрешённые поля (если isPublic false и запрос не от самого user — минимум или 404).
- DTO: UpdateMeDto с валидацией (опциональные поля, массив skills, locale enum и т.д.).
- Маппинг: исключать passwordHash во всех ответах (interceptor или в сервисе).

**Результат:** Фронт может получать и обновлять профиль текущего пользователя и смотреть публичный профиль по id.

**Файлы:** `src/modules/users/users.module.ts`, `src/modules/users/users.service.ts`, `src/modules/users/users.controller.ts`, `src/modules/users/dto/update-me.dto.ts`, при необходимости `users.profile.response.ts` (маппинг полей).

---

## Step 6 — Organizations module (CRUD, members, invites, accept)

**Цель:** Организации, участники, приглашения и принятие инвайта.

**Задачи:**
- Создать **OrganizationsModule**. Зависимости: PrismaModule, UsersModule (или только Prisma — решать по вкусу).
- **OrganizationsService:**  
  - `create(userId, dto)`: создание Organization + первый OrgMember (userId, role OWNER).  
  - `findById(id)`, `findMembers(organizationId)`, `findInvites(organizationId)` (только PENDING при необходимости).  
  - `createInvite(organizationId, dto, createdByUserId)`: проверка прав (member с ролью OWNER/MANAGER), создание OrgInvite (token = random string), возврат invite с ссылкой.  
  - `revokeInvite(inviteId, userId)`: проверка прав, обновление status REVOKED.  
  - `acceptInvite(token, userId)`: поиск invite по token, status PENDING, email совпадает с user.email; создание OrgMember, обновление invite (ACCEPTED, acceptedAt, acceptedByUserId). Вернуть invite, member, user.
- **OrganizationsController:**  
  - `POST /organizations` (JwtAuthGuard), `GET /organizations/:id`, `GET /organizations/:id/members`, `GET /organizations/:id/invites`.  
  - `POST /organizations/:id/invites` (CreateInviteDto), `POST /organizations/invites/:id/revoke`.  
  - `POST /organizations/invites/accept` (AcceptInviteDto: token) — может быть публичным с JWT (user уже залогинен).
- Проверка прав: хелпер или guard «user is member of organization with role in [OWNER, MANAGER, ...]».
- DTO с валидацией (email для invite, role enum).

**Результат:** Создание организации, приглашение по email, принятие инвайта по токену; контракт совместим с createOrgInvite, revokeOrgInvite, acceptOrgInvite.

**Файлы:** `src/modules/organizations/organizations.module.ts`, `src/modules/organizations/organizations.service.ts`, `src/modules/organizations/organizations.controller.ts`, DTOs, при необходимости guard `OrgMemberGuard` или проверки в сервисе.

---

## Step 7 — Opportunities module (CRUD, list with filters & cursor)

**Цель:** Создание, редактирование, листинг возможностей с фильтрами и курсорной пагинацией.

**Задачи:**
- Создать **OpportunitiesModule**. Зависимости: PrismaModule.
- **OpportunitiesService:**  
  - `create(userId, dto)`: проверка что user — член organization (organizerId = userId, organizationId из dto); создание Opportunity, spotsFilled = 0.  
  - `update(id, dto, userId)`: проверка прав (organizer или член той же org); обновление только разрешённых полей (не трогать organizerId, organizationId; spotsFilled обновлять отдельно при approve заявок).  
  - `findById(id)`: с учётом isHidden (для не-админа не показывать скрытые).  
  - `list(query)`: фильтры q (по title/description — ilike или full-text), category, type, organizerId; курсорная пагинация (limit, cursor по id или createdAt); сортировка по дате; исключать isHidden для не-админа. Возврат `{ items, nextCursor, total? }`.
- **OpportunitiesController:**  
  - `POST /opportunities` (JwtAuthGuard, Roles ORGANIZER), `PATCH /opportunities/:id` (JwtAuthGuard), `GET /opportunities/:id`, `GET /opportunities` (query: q, category, type, organizerId, limit, cursor).
- DTO: CreateOpportunityDto, UpdateOpportunityDto, ListOpportunitiesQueryDto. Валидация enum type, category из platform_settings при желании.
- Маппинг ответов под формат Opportunity из контрактов (включая organization как строку названия).

**Результат:** Фронт может создавать/редактировать возможности и получать список с пагинацией; контракт listOpportunities выполнен.

**Файлы:** `src/modules/opportunities/opportunities.module.ts`, `src/modules/opportunities/opportunities.service.ts`, `src/modules/opportunities/opportunities.controller.ts`, DTOs.

---

## Step 8 — Applications module (apply, cancel, list, update status)

**Цель:** Отклик на возможность, отмена, смена статуса организатором; при первом отклике — создание Conversation.

**Задачи:**
- Создать **ApplicationsModule**. Зависимости: PrismaModule, OpportunitiesModule, ConversationsModule (или создание conversation внутри ApplicationsService через Prisma).
- **ApplicationsService:**  
  - `apply(volunteerId, dto)`: проверка что opportunity существует и не closed/hidden; уникальность (opportunityId, volunteerId); создание Application (status PENDING, method, formPayload); создание Conversation (applicationId, volunteerId, organizerId с opportunity, opportunityId); возврат application + conversation (в формате контракта: conversation с messages: [], unread и т.д.).  
  - `cancel(applicationId, userId)`: проверка что userId = volunteer и status = PENDING; обновление status (можно ввести CANCELLED или оставить только reject со стороны орги). По контракту cancelApplication возвращает applicationId.  
  - `updateStatus(applicationId, dto, userId)`: проверка прав (organizer этой opportunity или член org); переход статуса PENDING → APPROVED/REJECTED, APPROVED → COMPLETED; обновление opportunity.spotsFilled при APPROVED; при смене статуса — создание системного сообщения в Conversation (если уже есть MessagesModule — вызвать создание message isSystem).  
  - `list(query)`: фильтры volunteerId, organizerId, opportunityId, status; курсорная пагинация.
- **ApplicationsController:**  
  - `POST /opportunities/:opportunityId/apply` (JwtAuthGuard, ApplyDto), `POST /applications/:id/cancel` (JwtAuthGuard), `PATCH /applications/:id/status` (UpdateStatusDto), `GET /applications` (query).
- DTO: ApplyDto (method, form?), UpdateStatusDto (status). Валидация enum ApplicationStatus.
- Ответ apply и updateStatus по контракту: application + conversation; updateApplicationStatus — application, conversation, systemMessage.

**Результат:** Отклик, отмена, смена статуса и листинг заявок работают; контракты applyToOpportunity, cancelApplication, updateApplicationStatus, listApplications покрыты.

**Файлы:** `src/modules/applications/applications.module.ts`, `src/modules/applications/applications.service.ts`, `src/modules/applications/applications.controller.ts`, DTOs. При необходимости вызов MessagesService для системного сообщения или прямая запись в Message.

---

## Step 9 — Conversations module (list, get one, org meta & assignment)

**Цель:** Список диалогов пользователя, один диалог по id; для организаций — назначение ответственного и meta (state, internalNote).

**Задачи:**
- Создать **ConversationsModule**. Зависимости: PrismaModule.
- **ConversationsService:**  
  - `listForUser(userId, query)`: диалоги где user = volunteer или organizer; фильтры opportunityId; курсорная пагинация. Для каждого conversation подставлять последнее сообщение, флаг unread (через conversation_reads или последнее message.createdAt > readAt). Формат ответа — массив Conversation с полями volunteerName, organizerName, opportunityTitle, applicationStatus (из связанных сущностей).  
  - `findOne(conversationId, userId)`: проверка что user участник; вернуть conversation с messages (или без, если messages отдельным эндпоинтом).  
  - `updateOrgMeta(organizationId, conversationId, dto, userId)`: проверка что user член org; обновление OrgConversationMeta (state, internalNote).  
  - `updateOrgAssignment(organizationId, conversationId, dto, userId)`: обновление OrgConversationAssignment (assignedToUserId, slaDueAt, priority).
- **ConversationsController:**  
  - `GET /conversations` (JwtAuthGuard, query), `GET /conversations/:id` (JwtAuthGuard).  
  - `PATCH /organizations/:orgId/conversations/:conversationId/meta`, `PATCH /organizations/:orgId/conversations/:conversationId/assignment` (JwtAuthGuard, OrgMemberGuard).
- DTO для meta (state, internalNote) и assignment (assignedToUserId, slaDueAt, priority).
- Маппинг списка под контракт ListConversationsResult (items с полями conversation из types.ts).

**Результат:** Фронт получает список диалогов и один диалог; орг может обновлять meta и назначение; контракт listConversations и updateOrgConversationMeta покрыты.

**Файлы:** `src/modules/conversations/conversations.module.ts`, `src/modules/conversations/conversations.service.ts`, `src/modules/conversations/conversations.controller.ts`, DTOs.

---

## Step 10 — Messages module (send, list, conversation read)

**Цель:** Отправка сообщения в диалог, листинг сообщений с пагинацией, отметка прочтения.

**Задачи:**
- Создать **MessagesModule**. Зависимости: PrismaModule; опционально — ChatModule (эмит message:new по WS в Step 11).
- **MessagesService:**  
  - `send(conversationId, senderId, dto)`: проверка что sender — volunteer или organizer этого conversation; создание Message (text, isSystem: false); обновление conversation_reads для отправителя (readAt = now); при необходимости создание вложений (entity_type message, entity_id = message.id) — или в следующем шаге с Files.  
  - `list(conversationId, userId, query)`: проверка что user участник; курсорная пагинация по createdAt; возврат messages.  
  - `markRead(conversationId, userId)`: upsert conversation_reads (readAt = now).
- **MessagesController:**  
  - `POST /conversations/:id/messages` (JwtAuthGuard, SendMessageDto), `GET /conversations/:id/messages` (query limit, cursor), `PATCH /conversations/:id/read` (JwtAuthGuard).
- DTO: SendMessageDto (text, attachments? — пока опционально).
- Ответ sendMessage по контракту: { message }.

**Результат:** Чат можно писать и читать через REST; контракт sendMessage и листинг сообщений работают.

**Файлы:** `src/modules/messages/messages.module.ts`, `src/modules/messages/messages.service.ts`, `src/modules/messages/messages.controller.ts`, DTOs.

---

## Step 11 — Chat WebSocket gateway

**Цель:** Реальное время: подключение по JWT, комнаты по conversationId, события message:new и typing.

**Задачи:**
- Установить `@nestjs/websockets`, `@nestjs/platform-socket.io`, `socket.io`.
- Создать **ChatModule**. ChatGateway с namespace (например `/chat`).
- При подключении: извлечь токен из handshake (query или auth header); верифицировать JWT (использовать тот же JwtService), положить userId в socket.data. При невалидном токене — disconnect.
- При входе в комнату: клиент шлёт событие `join` с conversationId; проверить что user участник (volunteerId или organizerId); `socket.join(\`conversation:${conversationId}\`)`.
- При отправке сообщения через REST (MessagesService): после создания Message вызвать в ChatGateway (через сервис или событие) `server.to(\`conversation:${conversationId}\`).emit('message:new', messagePayload)`. Либо использовать событие из приложения (EventEmitter2) и подписаться в gateway.
- Событие `typing`: клиент шлёт `typing` (conversationId); сервер ретранслирует в комнату `typing` (userId, conversationId). Без персистенции.
- Опционально: при нескольких инстансах — Redis adapter для Socket.IO (см. backend-architecture.md).
- Документировать для фронта: URL WS, события join, message:new, typing.

**Результат:** После отправки сообщения через REST все подключённые к этой комнате получают message:new; typing работает.

**Файлы:** `src/modules/chat/chat.module.ts`, `src/modules/chat/chat.gateway.ts`, интеграция вызова эмита из MessagesService (через ChatGateway или EventEmitter).

---

## Step 12 — Notifications module (create, list, mark read, WS emit)

**Цель:** Создание уведомлений, листинг для пользователя, отметка прочтения, доставка по WebSocket.

**Задачи:**
- Создать **NotificationsModule**. Зависимости: PrismaModule; опционально — отдельный NotificationsGateway или использование одного WS namespace.
- **NotificationsService:**  
  - `create(dto)`: dto = { userId, type, title, body?, link? }; вставка в Notification. После вставки — эмит по WS в канал `user:${userId}` (если gateway в этом же процессе — вызвать метод gateway; при мульти-инстанс — Redis Pub/Sub, подписчик шлёт в сокеты).  
  - `list(userId, query)`: курсорная пагинация, фильтр по read.  
  - `markRead(id, userId)`: проверка что notification.userId === userId; обновление read = true. `markAllRead(userId)`.
- **NotificationsController:**  
  - `GET /notifications` (JwtAuthGuard, query), `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`.
- **NotificationsGateway** (или общий gateway): при подключении подписать сокет на комнату `user:${userId}`. При create — emit в эту комнату событие `notification:new` с телом уведомления.
- Вызов NotificationsService.create из ApplicationsService (при смене статуса заявки), из MessagesService (при новом сообщении) — в следующих шагах или здесь заглушками событий.

**Результат:** Уведомления пишутся в БД и приходят по WS; фронт может показывать список и помечать прочитанными.

**Файлы:** `src/modules/notifications/notifications.module.ts`, `src/modules/notifications/notifications.service.ts`, `src/modules/notifications/notifications.controller.ts`, `src/modules/notifications/notifications.gateway.ts` (или интеграция в chat gateway).

---

## Step 13 — Files module (presigned URL, confirm attachment)

**Цель:** Выдача presigned S3 URL для загрузки и подтверждение вложения с записью в attachments.

**Задачи:**
- Установить `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`.
- Добавить в конфиг: S3 bucket, region, key/secret или IAM role; в .env.example — S3_BUCKET, S3_REGION, S3_ACCESS_KEY, S3_SECRET_KEY (или USE_IAM).
- **FilesService:**  
  - `getPresignedUploadUrl(dto, userId)`: dto = entityType, entityId, kind, name, mimeType, size. Проверка лимитов из PlatformSettings (maxUploadSizeBytes, allowedMimeTypes). Генерация key = `${entityType}/${entityId}/${cuid()}.${ext}`. Presigned PutObject (expires 15 min). Возврат { uploadUrl, key, expiresIn }.  
  - `confirmAttachment(dto, userId)`: dto = key, entityType, entityId, kind, name, mimeType, size. Проверка прав на entity (например для message — что conversation участник; для application — что volunteer; для org_verification — что org_user; для hour_entry — что volunteer). Формирование постоянного url (публичный путь или через CDN). Вставка в Attachment (entityType, entityId, kind, name, mimeType, size, url). Возврат attachment.
- **FilesController:**  
  - `POST /files/presigned-url` (JwtAuthGuard, PresignedUrlDto), `POST /files/confirm` (JwtAuthGuard, ConfirmAttachmentDto).
- Загрузка PlatformSettings при проверке лимитов (кэш в памяти или запрос в БД).
- При отсутствии S3 (локальная разработка): можно отдавать заглушку url или локальный путь; confirm всё равно пишет запись в БД.

**Результат:** Фронт получает URL для загрузки, заливает файл в S3, вызывает confirm и получает attachment для привязки к message/application и т.д.

**Файлы:** `src/modules/files/files.module.ts`, `src/modules/files/files.service.ts`, `src/modules/files/files.controller.ts`, DTOs, конфиг S3.

---

## Step 14 — Hours & Certificates module

**Цель:** Записи часов волонтёра, верификация организатором, генерация сертификата за период.

**Задачи:**
- Создать **HoursModule**. Зависимости: PrismaModule.
- **HoursService:**  
  - `addEntry(volunteerId, dto)`: dto = opportunityId, date, hours, note; проверка что volunteer участвовал (application с status APPROVED или COMPLETED); создание HourEntry (status PENDING, opportunityTitle из opportunity).  
  - `setStatus(entryId, dto, userId)`: проверка что userId = organizer этой opportunity; обновление status (VERIFIED/REJECTED), reviewerNote.  
  - `list(query)`: фильтры volunteerId, opportunityId, status; пагинация.
- **CertificatesService:**  
  - `generate(volunteerId, dto)`: dto = periodLabel (например "January 2026"); выборка HourEntry за период (по date) со status VERIFIED для этого volunteer; суммирование hours; создание Certificate (issuedAt, periodLabel, hoursTotal). Возврат certificate или null если нет часов.
- **HoursController:**  
  - `POST /hours` (JwtAuthGuard), `PATCH /hours/:id/status` (JwtAuthGuard), `GET /hours` (query).  
  - `POST /certificates/generate` (JwtAuthGuard, GenerateCertificateDto), `GET /certificates` (для текущего user).
- DTO с валидацией (periodLabel, date, hours > 0).

**Результат:** Контракты addHourEntry, setHourEntryStatus (или setHourEntryStatus отдельно), generateCertificate выполнены.

**Файлы:** `src/modules/hours/hours.module.ts`, `src/modules/hours/hours.service.ts`, `src/modules/hours/certificates.service.ts`, `src/modules/hours/hours.controller.ts`, DTOs.

---

## Step 15 — Org verification module

**Цель:** Подача заявки на верификацию организации, смена статуса админом/модератором.

**Задачи:**
- Создать **OrgVerificationModule**. Зависимости: PrismaModule.
- **OrgVerificationService:**  
  - `submit(orgUserId, dto)`: создание OrgVerificationRequest (orgUserId, orgName, website, inn, contactName, contactEmail, contactPhone, status IN_REVIEW, submittedAt). Вложения уже в attachments (entity_type org_verification, entity_id будет после создания request — либо два шага: сначала создаём request, потом фронт привязывает файлы к request.id).  
  - `setStatus(id, dto, userId)`: проверка роль ADMIN (или MODERATOR по политике); обновление status (APPROVED/REJECTED/IN_REVIEW), reviewerNote.  
  - `list(query)`: фильтр по status; для админа — все, пагинация.
- **OrgVerificationController:**  
  - `POST /org-verification` (JwtAuthGuard, SubmitOrgVerificationDto), `PATCH /org-verification/:id/status` (JwtAuthGuard, Roles ADMIN), `GET /org-verification` (JwtAuthGuard, Roles ADMIN, query).
- DTO: SubmitOrgVerificationDto (все поля из контракта), SetStatusDto (status, reviewerNote?).

**Результат:** Контракты submitOrgVerification, setOrgVerificationStatus выполнены; list для админки.

**Файлы:** `src/modules/org-verification/org-verification.module.ts`, `src/modules/org-verification/org-verification.service.ts`, `src/modules/org-verification/org-verification.controller.ts`, DTOs.

---

## Step 16 — Moderation module

**Цель:** Жалобы: список, смена статуса, назначение модератора, история.

**Задачи:**
- Создать **ModerationModule**. Зависимости: PrismaModule.
- **ModerationService:**  
  - `list(query)`: фильтры status, targetType, assignedToUserId; пагинация.  
  - `setStatus(id, dto, userId)`: проверка роль MODERATOR или ADMIN; обновление status, lastActionNote; запись в ModerationReportHistoryEntry (actorId, action, fromStatus, toStatus, note).  
  - `assign(id, assignedToUserId, userId)`: обновление assignedToUserId; запись в history ASSIGNED.  
  - При необходимости `create(reporterId, dto)` для подачи жалобы с фронта (отдельный эндпоинт).
- **ModerationController:**  
  - `GET /moderation/reports` (JwtAuthGuard, Roles MODERATOR | ADMIN, query), `PATCH /moderation/reports/:id` (SetModerationStatusDto), `PATCH /moderation/reports/:id/assign` (AssignDto).
- DTO: SetModerationStatusDto (status, note?), AssignDto (assignedToUserId).
- Ответ в формате контракта setModerationStatus (report с history).

**Результат:** Контракт setModerationStatus и листинг жалоб для модерации работают.

**Файлы:** `src/modules/moderation/moderation.module.ts`, `src/modules/moderation/moderation.service.ts`, `src/modules/moderation/moderation.controller.ts`, DTOs.

---

## Step 17 — Audit module

**Цель:** Запись аудит-событий из других сервисов и чтение лога админом.

**Задачи:**
- Создать **AuditModule**. Зависимости: PrismaModule.
- **AuditService:**  
  - `create(dto)`: dto = actorId, actorRole, action, targetType, targetId, details?; вставка в AuditEvent. Без проверок (вызывается из доверенных сервисов).  
  - `list(query)`: фильтры actorId, targetType, targetId; пагинация; только для ADMIN.
- **AuditController:**  
  - `GET /admin/audit` (JwtAuthGuard, Roles ADMIN, query).
- В ключевых местах (UsersService при смене role/status, ModerationService при setStatus, OrgVerification при setStatus, Applications при updateStatus и т.д.) вызывать AuditService.create. Можно ввести события (EventEmitter2) и слушать в AuditModule, чтобы не тянуть зависимость Audit в каждый модуль.

**Результат:** Критические действия пишутся в audit_events; админ может читать лог.

**Файлы:** `src/modules/audit/audit.module.ts`, `src/modules/audit/audit.service.ts`, `src/modules/audit/audit.controller.ts`. Вызовы audit.create из UsersModule, ModerationModule и т.д. (или через события).

---

## Step 18 — Analytics module (product events)

**Цель:** Трекинг продуктовых событий и чтение для админки.

**Задачи:**
- Создать **AnalyticsModule**. Зависимости: PrismaModule.
- **AnalyticsService:**  
  - `track(dto, userId?)`: dto = name, occurredAt?, props?; вставка в ProductEvent (actorId = userId).  
  - `list(query)`: фильтры name, actorId; пагинация; только для ADMIN.
- **AnalyticsController:**  
  - `POST /events/track` (OptionalJwtGuard, TrackEventDto), `GET /admin/analytics/events` (JwtAuthGuard, Roles ADMIN, query).
- DTO: TrackEventDto (name, occurredAt?, props?).

**Результат:** Контракты trackEvent, listProductEvents выполнены.

**Файлы:** `src/modules/analytics/analytics.module.ts`, `src/modules/analytics/analytics.service.ts`, `src/modules/analytics/analytics.controller.ts`, DTOs.

---

## Step 19 — Admin module (users role/status, platform settings, opportunity visibility)

**Цель:** Админские операции: смена роли/статуса пользователя, настройки платформы, скрытие возможности.

**Задачи:**
- Создать **AdminModule**. Импорт UsersModule, ModerationModule, OpportunitiesModule (или прямые вызовы Prisma/сервисов).
- **AdminUsersService** (или расширить UsersService):  
  - `setUserRole(userId, role, adminId)`: проверка текущий user ADMIN; обновление user.role; вызов AuditService.create.  
  - `setUserStatus(userId, status, adminId)`: то же; при status SUSPENDED/DELETED — инвалидация refresh токенов (удаление из БД или Redis).  
  - `listUsers(query)`: поиск, фильтр по role/status; пагинация.
- **AdminSettingsService:**  
  - `getPlatformSettings()`: чтение одной записи PlatformSettings (или дефолт).  
  - `updatePlatformSettings(dto, adminId)`: обновление categories, maxFilesPerUpload, maxUploadSizeBytes, allowedMimeTypes, moderationSettings; AuditService.create.
- **AdminOpportunitiesService** (или в OpportunitiesService):  
  - `setVisibility(opportunityId, hidden, reason?, adminId)`: обновление isHidden, hiddenReason, hiddenAt; AuditService.create.
- **AdminController:**  
  - `PATCH /admin/users/:id/role` (Roles ADMIN), `PATCH /admin/users/:id/status` (Roles ADMIN), `GET /admin/users` (query).  
  - `GET /admin/settings`, `PATCH /admin/settings` (Roles ADMIN).  
  - `PATCH /admin/opportunities/:id/visibility` (Roles ADMIN).
- DTO с валидацией (role enum, status enum, settings schema).

**Результат:** Контракты setUserRole, setUserStatus, updatePlatformSettings, setOpportunityVisibility выполнены; listUsers и чтение audit/analytics уже в предыдущих шагах.

**Файлы:** `src/modules/admin/admin.module.ts`, `src/modules/admin/admin.controller.ts`, сервисы или делегирование в Users/Opportunities/Settings, DTOs.

---

## Step 20 — RPC API gateway (совместимость с фронтом)

**Цель:** Единая точка входа в формате текущего фронта: POST /api/:action с телом запроса; маршрутизация в нужный сервис и формат ответа по контрактам.

**Задачи:**
- Создать **ApiGatewayModule** (или оставить один контроллер в app). Контроллер `POST /api/:action` (или маппинг каждого action на отдельный метод).
- Для каждого метода из `api/contracts.ts`: разбор body, извлечение currentUser из JWT (где нужно), вызов соответствующего сервиса, возврат в формате контракта (например listOpportunities → { items, nextCursor, total }).
- Маппинг action → handler: listOpportunities → OpportunitiesService.list, applyToOpportunity → ApplicationsService.apply, sendMessage → MessagesService.send, updateMe → UsersService.updateMe, и т.д. Полный список по contracts.
- Ошибки: уже в формате ApiError (code, message) через HttpExceptionFilter.
- Либо: не делать RPC, а перевести фронт на REST (тогда этот шаг — «документировать REST и обновить api/client.ts на фронте»).

**Результат:** Фронт с VITE_API_MODE=http и VITE_API_BASE_URL на этот бекенд работает без смены контрактов; все вызовы из api/client.ts проходят через /api/:action.

**Файлы:** `src/modules/api-gateway/api-gateway.controller.ts` (или rpc-api.controller.ts с полным маппингом), при необходимости тонкие DTO под каждый action.

---

## Step 21 — Redis (optional, refresh tokens & rate limit)

**Цель:** Вынести refresh токены в Redis (опционально заменить хранение в БД); rate limit на login/register.

**Задачи:**
- Установить `ioredis`, `@nestjs/throttler` (или кастомный guard с Redis).
- Подключить Redis в ConfigModule (REDIS_URL). Создать RedisModule с провайдером Redis (один клиент на приложение).
- В AuthService: при refresh — проверять наличие ключа `refresh:${token}` в Redis (значение userId), TTL как срок жизни refresh. При выдаче новой пары — записать новый ключ, удалить старый. При logout — удалить ключ. Либо хранить refresh по-прежнему в БД и дублировать в Redis для быстрой инвалидации.
- Throttler: лимит на POST /auth/login и POST /auth/register по IP (например 10 запросов в минуту). Использовать Redis storage для Throttler при нескольких инстансах.
- Health: проверка Redis (ping) в HealthController; при недоступности Redis — 503 или warning.

**Результат:** Refresh можно инвалидировать централизованно; защита от брутфорса по логину.

**Файлы:** `src/modules/redis/redis.module.ts`, обновление AuthService, ThrottlerModule с Redis, health.

---

## Step 22 — Seed & platform settings default

**Цель:** Начальные данные для разработки и дефолтная запись platform_settings.

**Задачи:**
- В Prisma: скрипт seed (package.json "prisma": { "seed": "ts-node prisma/seed.ts" } или tsx).
- Seed: создать одну запись PlatformSettings (categories = ['ecology', 'education', ...], maxFilesPerUpload = 5, maxUploadSizeBytes = 10*1024*1024, allowedMimeTypes = ['image/*', 'application/pdf'], moderationSettings = { slaHours: 24, reportReasons: [...], ... }). При наличии — создать тестового админа (email, password hash) и тестовые организации/opportunities по желанию.
- В приложении: при старте проверять наличие хотя бы одной PlatformSettings; если нет — создать дефолтную (миграция или onModuleInit в отдельном сервисе).

**Результат:** После `npx prisma migrate dev` и `npx prisma db seed` в БД есть настройки платформы и при необходимости тестовый пользователь.

**Файлы:** `prisma/seed.ts`, обновление package.json, при необходимости bootstrap в AppService/OnModuleInit.

---

## Порядок выполнения (кратко)

1. Project init & base  
2. Prisma schema & PrismaModule  
3. Common (guards, decorators)  
4. Auth  
5. Users  
6. Organizations  
7. Opportunities  
8. Applications  
9. Conversations  
10. Messages  
11. Chat WebSocket  
12. Notifications  
13. Files  
14. Hours & Certificates  
15. Org verification  
16. Moderation  
17. Audit  
18. Analytics  
19. Admin  
20. RPC API gateway  
21. Redis (optional)  
22. Seed & platform settings  

После шага 20 фронт можно переключить на живой бекенд; шаги 21–22 повышают production-ready и удобство разработки.
