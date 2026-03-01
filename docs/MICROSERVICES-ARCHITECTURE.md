# Volunex — обзор проекта и целевая архитектура

Кратко: что есть сейчас (стек, функционал, структура) и как целевая микросервисная архитектура.

---

# Часть I. Текущий проект (как есть)

## Стек

| Слой | Технологии |
|------|-------------|
| **Фронт** | React 19, Vite 6, TypeScript 5.8, Tailwind v4 (@tailwindcss/vite), React Router 7, Zustand, i18next (RU/EN), Framer Motion, Recharts, Lucide, Leaflet (карта) |
| **Бэкенд** | NestJS 11, Prisma 6, PostgreSQL 16, Passport JWT, bcrypt, class-validator, Helmet, Throttler, Socket.io, EventEmitter, AWS SDK (S3-совместимое хранилище), Nodemailer, ioredis (Redis) |
| **Деплой** | Docker Compose: postgres, backend (Node), web (nginx + статика фронта), HTTPS (Let's Encrypt), volumes для БД и сертификатов |

**Структура репозитория:** фронт в корне (без `src/`), бэкенд в `backend/`, деплой-конфиги в `deploy/`, документация в `docs/`.

---

## Роли и доступ

- **GUEST** — только лендинг, каталог, детали инициатив, карта, логин/регистрация.
- **VOLUNTEER** — отклики, мои заявки, сообщения, чат, часы и сертификаты, рекомендации, профиль, настройки.
- **ORGANIZER** — дашборд, создание/редактирование инициатив, управление заявками по инициативе, верификация организации, команда и инвайты, inbox, flow.
- **MODERATOR** — модерация (очередь, отчёты, мои действия, статистика), рекомендации.
- **ADMIN** — всё выше + админка: пользователи, настройки платформы, модерация, верификация организаций, аудит, аналитика.

Вход по JWT (access + refresh). Защита маршрутов: `ProtectedRoute`, `RoleRoute`; на бэке — `JwtAuthGuard`, `RolesGuard`.

---

## Фронт: основные страницы и маршруты

| Маршрут | Кто | Назначение |
|---------|-----|------------|
| `/` | все | Лендинг |
| `/opportunities`, `/opportunities/:id`, `/opportunities/:id/apply` | все / volunteer | Каталог, детали, отклик |
| `/map` | все | Карта (заглушка) |
| `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/suspended` | все | Авторизация и восстановление пароля |
| `/app`, `/app/completed`, `/app/leaderboard` | volunteer | Дашборд волонтёра, завершённые, лидерборд |
| `/org`, `/org/flow`, `/org/opportunities/:id/applicants`, `/org/team`, `/org/inbox`, `/org/verification` | organizer | Дашборд орг., поток, заявки по инициативе, команда, inbox, верификация |
| `/create-event`, `/org/opportunities/:id/edit` | organizer | Создание/редактирование инициативы |
| `/my-projects`, `/my-applications`, `/my-initiatives` | по роли | Общий редирект, заявки волонтёра, инициативы организатора |
| `/messages` | volunteer, organizer | Чаты |
| `/me`, `/profile/:id`, `/settings` | авторизованные | Профиль, публичный профиль, настройки |
| `/hours`, `/recommendations` | volunteer (hours), все роли (recommendations) | Часы и сертификаты, рекомендации (AI — заглушка) |
| `/moderation`, `/moderation/stats`, `/moderation/my-actions`, `/my-reports` | moderator/admin, все | Модерация, статистика, мои действия, мои жалобы |
| `/admin/*` (users, moderation, org-verification, settings, audit, analytics) | admin | Админ-панель |
| `/join/:token` | по ссылке | Принятие инвайта в организацию |
| `/onboarding` | volunteer, organizer | Онбординг |

Состояние: Zustand (`store.ts`) — пользователь, возможности, заявки, диалоги, уведомления, настройки платформы, часы, сертификаты, модерация, верификация и т.д. Единый слой API: `api/client.ts`, контракты в `api/contracts.ts`; режим `mock` или `http` задаётся через `VITE_API_MODE` и `VITE_API_BASE_URL`.

---

## Бэкенд: модули и API

Один монолит на NestJS. Модули: **Auth**, **Users**, **Organizations**, **Opportunities**, **OrgVerification**, **Applications**, **Conversations**, **Messages**, **Chat** (WebSocket), **Notifications**, **Files** (presigned S3), **Hours**, **Moderation**, **Audit**, **Admin**, **Analytics**, **Health**, **Bootstrap**, **Prisma**, **Redis**, **Throttler**. Единая точка входа для фронта — **RpcApiController** (один POST-эндпоинт по контракту из `api/contracts.ts`).

- **Auth:** регистрация, логин, refresh, сброс пароля (запрос + сброс по токену). Whitelist: по умолчанию включён с пустым списком; задаётся `WHITELIST_ENABLED`, `WHITELIST_EMAILS` (см. `deploy/WHITELIST.md`).
- **Пользователи:** профиль (update me), список для админа, смена роли/статуса, видимость.
- **Организации:** CRUD, инвайты (создание, принятие, отзыв).
- **Инициативы (opportunities):** CRUD, фильтры, пагинация, видимость (админ).
- **Заявки (applications):** создание, смена статуса (pending/approved/rejected/completed), список по инициативе и для пользователя.
- **Диалоги и сообщения:** конверсации по заявке, сообщения, вложения; чат по WebSocket.
- **Уведомления:** список, прочтение, типы (статус заявки, новое сообщение, обновление инициативы, модерация, системные).
- **Файлы:** presigned URL для загрузки (S3-совместимое хранилище).
- **Часы и сертификаты:** внесение часов, верификация, генерация сертификатов.
- **Верификация организаций:** подача заявки, статусы (not_submitted, in_review, approved, rejected), админ-одобрение/отклонение.
- **Модерация:** жалобы (user/opportunity/message), статусы (open, in_review, resolved, rejected), назначение модератора, смена статуса.
- **Аудит:** события для админки (тип, актор, метаданные).
- **Аналитика:** трекинг событий (track event).
- **Админка:** настройки платформы, управление пользователями, модерация, верификация орг., аудит, аналитика.
- **Health:** проверка БД (в production без деталей), тестовый эндпоинт в production отключён.

Глобально: ValidationPipe, HttpExceptionFilter (в т.ч. 429 → «Слишком много запросов. Попробуйте позже.»), CORS из конфига, Helmet.

### События (внутри процесса, EventEmitter2)

Брокера сообщений (Redis/RabbitMQ) **нет** — только in-process `@nestjs/event-emitter`. Сейчас используются три события:

| Событие | Кто шлёт | Кто слушает | Что происходит |
|--------|----------|-------------|----------------|
| **notification.created** | NotificationsService после создания уведомления в БД | NotificationsGateway | Пуш в WebSocket комнату пользователя (`notification:new`), чтобы клиент сразу увидел уведомление. |
| **chat.message.created** | MessagesService после сохранения сообщения в БД | ChatGateway | Рассылка в комнату диалога (`message:new`), чтобы все участники чата получили сообщение в реальном времени. |
| **audit.event** | ModerationService (смена статуса модерации), OrgVerificationService (смена статуса верификации) | AuditService (подписка в `onModuleInit`) | Запись события в таблицу `AuditEvent` (актор, действие, цель, детали) для админки. |

Остальные действия (смена роли/статуса пользователя, смена видимости инициативы, настройки платформы и т.д.) пишут в аудит **синхронно** через вызов `AuditService.create()` из RPC/сервисов, без событий. Целевая асинхронная связь через брокер (Часть II) пока не реализована.

**Рекомендация: ввести брокер сообщений.** Плюсы: (1) устойчивость — при падении процесса сообщение не теряется, обработчик дочитает после рестарта; (2) подготовка к микросервисам — при разделении сервисов те же потоки событий пойдут через брокер между приложениями; (3) несколько реплик backend — подписчик получит сообщение ровно один раз (consumer group). Уже есть зависимость на Redis в коде (refresh-токены, health); Redis в production сейчас не поднят в `docker-compose`. Логичный шаг — добавить сервис Redis в compose, завести слой событий через Redis (Redis Streams или Bull/BullMQ): публикация при создании уведомления/сообщения и при эмите audit.event, подписчики те же (NotificationsGateway, ChatGateway, AuditService), но читают из очереди/стрима. Тогда при отказе бэка события не пропадут, а при будущем разбиении на сервисы достаточно перенести воркеры в нужный сервис.

---

## База данных (Prisma)

Одна БД PostgreSQL. Основные сущности: **User** (роль, статус, email, пароль), **Organization**, **OrgMember**, **OrgInvite**, **Opportunity**, **Application**, **Conversation**, **Message**, **Attachment**, **Notification**, **File** (storageKey, метаданные), **HourEntry**, **Certificate**, **OrgVerificationRequest**, **ModerationReport**, **AuditEvent**, **PlatformSettings**, **Review**, плюс справочники для inbox (OrgConversationAssignment, OrgConversationMeta, OrgQuickReply и т.д.). Перечислены ключевые enum’ы: UserRole, UserStatus, ApplicationStatus, OrgVerificationStatus, ModerationReportStatus, HourEntryStatus и др. Seed создаёт тестовых пользователей по ролям с заданными паролями (см. WHITELIST.md).

---

## Деплой и безопасность

- **Docker Compose:** сервисы `postgres`, `backend`, `web` (фронт собран в образ, nginx раздаёт статику и проксирует API на backend). Переменные: `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGIN`, `FRONTEND_URL`, `WHITELIST_*`, при необходимости S3 и почта.
- **Nginx:** в `deploy/nginx.conf` — HTTPS, проксирование на backend.
- **Чеклист:** `deploy/SECURITY-CHECKLIST.md` — секреты в .env, CORS/FRONTEND_URL, смена паролей seed, rate limit, логи.
- **Whitelist:** `deploy/WHITELIST.md` — включение/выключение входа, список email, пароли учёток из seed.

---

## Документация и прочее

- **PROJECT_STATUS_AND_PLAN.md** — статус фронта/бэка, фазы A/B/C, backlog.
- **docs/backend-architecture.md**, **docs/database-schema-full.md** — архитектура бэка и схема БД.
- **docs/audit-pages-roles.md**, **docs/sitemap.md**, **docs/positioning-and-icp.md**, **docs/product-strategy-analysis.md** — роли, карта сайта, позиционирование.
- **deploy/REACT-PROBLEM-SUMMARY.md**, **deploy/SERVER-CHECK.md** — заметки по деплою и проблемам.

Целевое разбиение на микросервисы и порядок внедрения — ниже.

---

# Часть II. Микросервисная архитектура (целевая)

Целевое разбиение монолита: отдельные БД, событийная связь, API Gateway.

---

## 1. Сервисы и границы

| Сервис | Назначение | Собственные данные (БД) | Порт |
|--------|------------|--------------------------|------|
| **API Gateway** | Единая точка входа, маршрутизация, rate limit, иногда BFF | нет | 80/443 |
| **Auth** | Регистрация, логин, JWT, refresh, сброс пароля, сессии | users (только auth-поля), sessions, refresh_tokens | 3001 |
| **Core** | Пользователи (профиль), организации, возможности, заявки, часы, сертификаты, файлы, верификация организаций | users (профиль), orgs, opportunities, applications, hours, files, org_verification | 3002 |
| **Notifications** | Уведомления, чат, сообщения, WebSocket | notifications, conversations, messages | 3003 |
| **Moderation** | Модерация, админка, аудит, аналитика | moderation_reports, audit_events, platform_settings, аналитика | 3004 |

**Внутренние границы Core.** Сервис Core получается «толстым» — по сути почти весь монолит минус Auth и Notifications. Для независимого масштабирования и деплоя его рано или поздно имеет смысл дробить. Стоит заранее наметить логические границы: **Opportunities + Applications** (каталог, отклики), **Hours + Certificates** (учёт часов, сертификаты), **Files** (хранилище, presigned URL), **Org verification** (заявки на верификацию). Сначала — модули внутри одного приложения, при росте — вынос в отдельные сервисы.

---

## 2. Схема взаимодействия

```
                    ┌─────────────────────────────────────────┐
                    │              API Gateway (nginx)         │
                    │   /auth → Auth  /api → Core             │
                    │   /notifications → Notifications        │
                    │   /admin, /moderation → Moderation      │
                    └─────────────────────────────────────────┘
                                      │
         ┌────────────────────────────┼────────────────────────────┐
         │                            │                            │
         ▼                            ▼                            ▼
┌─────────────────┐        ┌─────────────────┐        ┌─────────────────┐
│      Auth        │        │      Core        │        │  Notifications   │
│  (JWT, sessions) │        │ (CRUD, бизнес)  │        │ (WS, push)      │
│  DB: auth        │        │  DB: core       │        │  DB: notif      │
└────────┬─────────┘        └────────┬────────┘        └────────┬────────┘
         │                            │                            │
         │   "UserRegistered"         │   "ApplicationCreated"    │
         │   "TokenRevoked"           │   "HoursApproved"          │
         └──────────────┬─────────────┴──────────────┬─────────────┘
                        │                            │
                        ▼                            ▼
                 ┌─────────────────────────────────────────┐
                 │           Message Broker (Redis/RabbitMQ)│
                 │           или Event Bus                  │
                 └─────────────────────────────────────────┘
                        │                            │
                        ▼                            ▼
                 ┌─────────────────┐        ┌─────────────────┐
                 │   Moderation    │        │  Notifications   │
                 │  (подписка на   │        │  (подписка на    │
                 │   события)      │        │   события)       │
                 │  DB: moderation │        │  уже выше        │
                 └─────────────────┘        └─────────────────┘
```

- **Синхронно:** клиент → Gateway → нужный сервис → ответ.
- **Асинхронно:** сервис публикует событие (UserRegistered, OpportunityPublished, ReportCreated и т.д.), другие сервисы подписаны и реагируют (отправка уведомления, запись в аудит, обновление аналитики).

---

## 3. Базы данных (по-взрослому)

Каждый сервис — своя БД (или отдельная схема в одном PostgreSQL, но логически разделены).

| БД | Сервис | Основные сущности |
|----|--------|--------------------|
| **auth_db** | Auth | user (id, email, password_hash, role, status), session, refresh_token |
| **core_db** | Core | user_profile (id, user_id из Auth), organization, opportunity, application, hour_entry, certificate, file_attachment, org_verification_request |
| **notifications_db** | Notifications | notification, conversation, message |
| **moderation_db** | Moderation | moderation_report, audit_event, platform_setting, analytics_snapshot |

- **user_id** в Core/Notifications/Moderation — это ID из Auth (ссылка на «чужой» сервис только по ID, без FK в другую БД).
- Дублирование не делаем: профиль, роли, email живут в Auth; в Core только то, что нужно для возможностей/заявок (например display name, avatar_url — кэш или повтор при необходимости).

**Консистентность при удалении пользователя.** Документ почти не затрагивает сценарий: пользователь удалён в Auth, а в Core остались его заявки, чаты, часы. Нужна явная стратегия: (1) **soft delete** в Auth (status = DELETED), данные в Core не трогаем, при отображении показываем «удалённый пользователь»; (2) событие **UserDeleted** из Auth в брокер, подписчики (Core, Notifications, Moderation) выполняют каскадную очистку/анонимизацию; (3) или запрет «жёсткого» удаления до переноса/архива данных. Выбор зафиксировать в контракте Auth и в документации.

---

## 4. Общение между сервисами

### Синхронное (HTTP)

- **Frontend → Gateway → сервис** — как сейчас по путям.
- **Core → Auth:** «проверить токен» или «дать user по id» (внутренний HTTP, только в приватной сети).
- **Moderation → Auth:** то же для проверки прав админа/модератора.

Контракты: REST или внутренний RPC (tRPC/gRPC), версионирование URL или заголовком.

### Асинхронное (события)

- **Брокер:** Redis (Streams или **BullMQ** — покроет потребности на текущем масштабе), при росте — RabbitMQ или Kafka.
- **Формат события:** например `{ type: "UserRegistered", payload: { userId, email, role }, timestamp }`.
- **Кто публикует:** Auth (UserRegistered, PasswordResetRequested), Core (OpportunityPublished, ApplicationSubmitted, HoursApproved), Moderation (ReportResolved).
- **Кто подписан:** Notifications — на все события, чтобы слать уведомления; Moderation — на события для аудит-лога и аналитики.

Идемпотентность: обработчик по `eventId` или по (type + aggregateId) не обрабатывает одно и то же событие дважды.

---

## 5. Auth и JWT

- **Auth** — единственный сервис, который выдаёт JWT (access + refresh).
- Остальные сервисы **не** хранят пароли; проверяют JWT либо по публичному ключу (RS256), либо по общему секрету (HS256) + при необходимости запрос в Auth «валиден ли токен/сессия».
- В JWT claims: `userId`, `email`, `role`, `orgId` (если есть). Этого достаточно, чтобы Core/Moderation/Notifications не дергали Auth на каждый запрос.

**Роль в токене и смена роли.** При смене роли админом (например, понижение модератора) старый JWT остаётся валидным до истечения срока. Для платформы с модерацией это риск. Варианты: **короткий TTL** access-токена (например 15 мин) и частый refresh; **blacklist** в Redis (при смене роли/логауте класть token id в blacklist, при проверке — смотреть в Redis); для критичных операций — **запрос в Auth** «актуальная ли роль у этого userId». Выбор зафиксировать до перехода на микросервисы.

---

## 6. API Gateway

- **Реализация:** nginx (как сейчас) или Kong/Traefik, либо отдельный BFF на Node/Nest.
- **Маршруты:**
  - `POST /auth/*` → Auth
  - `GET/POST /api/users/*`, `/api/organizations/*`, `/api/opportunities/*`, `/api/applications/*`, `/api/hours/*`, `/api/files/*`, `/api/org-verification/*` → Core
  - `GET/POST /api/notifications/*`, WebSocket `/ws` → Notifications
  - `GET/POST /admin/*`, `/moderation/*`, `/api/audit/*`, `/api/analytics/*` → Moderation
- В Gateway или в каждом сервисе: проверка JWT (если не в Gateway — каждый сервис сам валидирует токен).

**Единый RPC-эндпоинт (текущий монолит).** Сейчас фронт ходит в один POST-эндпоинт по контракту (RpcApiController) — нестандартно для NestJS. При переходе к микросервисам и маршрутизации через nginx по путям (`/api/opportunities/*` → Core, `/api/notifications/*` → Notifications) этот паттерн усложнит роутинг: один URL на фронте не развести по разным бэкендам. Стоит заранее решить: **оставляем** единый BFF/Gateway, который принимает RPC и сам дергает нужный сервис, либо **переходим** на классический REST (или gRPC) по ресурсам, чтобы Gateway просто проксировал по путям без разбора тела запроса.

---

## 7. Деплой (Docker)

```yaml
# Упрощённо
services:
  postgres_auth:
    image: postgres:16-alpine
    volumes: [pg_auth:/var/lib/postgresql/data]
    environment: POSTGRES_DB=auth_db ...

  postgres_core:
    image: postgres:16-alpine
    volumes: [pg_core:/var/lib/postgresql/data]
    ...

  postgres_notifications:
    ...

  postgres_moderation:
    ...

  redis:
    image: redis:7-alpine

  auth:
    build: ./services/auth
    environment: DATABASE_URL=..., JWT_SECRET=..., REDIS_URL=...
    depends_on: [postgres_auth, redis]

  core:
    build: ./services/core
    environment: DATABASE_URL=..., AUTH_SERVICE_URL=http://auth:3001, REDIS_URL=...
    depends_on: [postgres_core, auth, redis]

  notifications:
    build: ./services/notifications
    depends_on: [postgres_notifications, redis]

  moderation:
    build: ./services/moderation
    depends_on: [postgres_moderation, auth, redis]

  gateway:
    build: ./gateway   # или образ nginx с конфигом
    ports: ["80:80", "443:443"]
    volumes: [./deploy/nginx.conf, /etc/letsencrypt]
    depends_on: [auth, core, notifications, moderation]
```

Nginx-конфиг gateway проксирует по путям на соответствующие сервисы (как в разделе 6).

---

## 8. Порядок внедрения (поэтапно)

1. **Инфраструктура:** Redis (или RabbitMQ), отдельные БД/схемы для каждого будущего сервиса; в nginx заложить маршруты под сервисы (пока бэкенд один — все пути в него).
2. **Auth:** вынести Auth в отдельное приложение + auth_db; фронт и остальной бэкенд ходят в Auth за JWT; Core/другие проверяют JWT (секрет или Auth API).
3. **События:** один брокер, Auth и Core публикуют события; Notifications подписан и шлёт уведомления (пока можно без отдельного сервиса — один worker в Core).
4. **Notifications:** вынести в отдельный сервис + notifications_db, WebSocket и рассылки там; подписка на события из брокера.
5. **Core:** оставить в нём только домен ядра (users, orgs, opportunities, applications, hours, files, org-verification); убрать из монолита то, что уже в Auth и Notifications.
6. **Moderation:** вынести админку/модерацию/аудит в отдельный сервис + moderation_db; подписка на события для аудита.
7. **Gateway:** при необходимости заменить «просто nginx» на конфиг с явными upstream’ами по сервисам (или на Kong/Traefik).

---

## 9. Что получится «по качеству»

- Чёткие границы: один сервис — один домен, свои таблицы, свой деплой.
- Масштабирование: можно поднимать больше реплик Notifications или Core независимо.
- Технологии: можно позже переписать один сервис на другом стеке (например Notifications на Go).
- Отказоустойчивость: падение одного сервиса не роняет всё (при правильном обработке ошибок и таймаутах).
- Сложность: мониторинг, трейсинг, дебаг распределённых запросов, консистентность через события — это и есть «по-взрослому».

Оценка по срокам при одном разработчике: **1,5–2 месяца** на полное разбиение с отдельными БД и событийной связью.

---

## 10. Observability и миграция данных

**Observability** в документе не описана, но для распределённой системы это не «потом», а **с первого дня**. Нужно заложить: **логирование** (структурированные логи, корреляция по request id); **трейсинг** (OpenTelemetry или аналог — один trace на запрос через Gateway и сервисы); **метрики** (латентность, ошибки, очереди брокера). Иначе отладка и поиск узких мест превратятся в боль. Стоит добавить в план миграции пункт «настроить логи + трейсинг + метрики до или сразу после выноса первого сервиса».

**Миграция данных** при разделении БД — обычно самая болезненная часть. Как режем монолитную БД: выносим таблицы в отдельные БД сервисов, переключаем запись на новые БД, мигрируем исторические данные скриптами? Или дублируем запись в старую и новую БД в переходный период? Нужна явная стратегия (поэтапный перенос таблиц, downtime или dual-write, откат) и описание в документе, иначе разделение упрётся в «как без потери данных переключить Core на core_db».

---

## 11. Риски и резюме

Архитектура (4 сервиса, границы, поэтапный план, Redis как брокер, BullMQ на текущем масштабе) — **адекватна** для проекта такого размера. Главный риск — **преждевременная микросервисность**. Если одна команда и нет реальных проблем с масштабированием или деплоем, **монолит с чёткими модулями + Redis для событий** может быть оптимальнее, чем четыре отдельных сервиса с четырьмя базами: меньше операционной нагрузки, проще отладка. Микросервисы решают не только технические, но и **организационные** задачи — разные команды, разный цикл релизов, независимые стеки. Имеет смысл дробить, когда появятся эти потребности, а до того — держать границы в коде (модули, события через брокер) без физического разделения на процессы и БД.
