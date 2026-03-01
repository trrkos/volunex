# Микросервисная архитектура Volunex (целевая)

Документ описывает целевое разбиение монолита на микросервисы «по-взрослому»: отдельные БД, событийная связь, API Gateway.

---

## 1. Сервисы и границы

| Сервис | Назначение | Собственные данные (БД) | Порт |
|--------|------------|--------------------------|------|
| **API Gateway** | Единая точка входа, маршрутизация, rate limit, иногда BFF | нет | 80/443 |
| **Auth** | Регистрация, логин, JWT, refresh, сброс пароля, сессии | users (только auth-поля), sessions, refresh_tokens | 3001 |
| **Core** | Пользователи (профиль), организации, возможности, заявки, часы, сертификаты, файлы, верификация организаций | users (профиль), orgs, opportunities, applications, hours, files, org_verification | 3002 |
| **Notifications** | Уведомления, чат, сообщения, WebSocket | notifications, conversations, messages | 3003 |
| **Moderation** | Модерация, админка, аудит, аналитика | moderation_reports, audit_events, platform_settings, аналитика | 3004 |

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

---

## 4. Общение между сервисами

### Синхронное (HTTP)

- **Frontend → Gateway → сервис** — как сейчас по путям.
- **Core → Auth:** «проверить токен» или «дать user по id» (внутренний HTTP, только в приватной сети).
- **Moderation → Auth:** то же для проверки прав админа/модератора.

Контракты: REST или внутренний RPC (tRPC/gRPC), версионирование URL или заголовком.

### Асинхронное (события)

- **Брокер:** Redis Streams или RabbitMQ (или Kafka при росте).
- **Формат события:** например `{ type: "UserRegistered", payload: { userId, email, role }, timestamp }`.
- **Кто публикует:** Auth (UserRegistered, PasswordResetRequested), Core (OpportunityPublished, ApplicationSubmitted, HoursApproved), Moderation (ReportResolved).
- **Кто подписан:** Notifications — на все события, чтобы слать уведомления; Moderation — на события для аудит-лога и аналитики.

Идемпотентность: обработчик по `eventId` или по (type + aggregateId) не обрабатывает одно и то же событие дважды.

---

## 5. Auth и JWT

- **Auth** — единственный сервис, который выдаёт JWT (access + refresh).
- Остальные сервисы **не** хранят пароли; проверяют JWT либо по публичному ключу (RS256), либо по общему секрету (HS256) + при необходимости запрос в Auth «валиден ли токен/сессия».
- В JWT claims: `userId`, `email`, `role`, `orgId` (если есть). Этого достаточно, чтобы Core/Moderation/Notifications не дергали Auth на каждый запрос.

---

## 6. API Gateway

- **Реализация:** nginx (как сейчас) или Kong/Traefik, либо отдельный BFF на Node/Nest.
- **Маршруты:**
  - `POST /auth/*` → Auth
  - `GET/POST /api/users/*`, `/api/organizations/*`, `/api/opportunities/*`, `/api/applications/*`, `/api/hours/*`, `/api/files/*`, `/api/org-verification/*` → Core
  - `GET/POST /api/notifications/*`, WebSocket `/ws` → Notifications
  - `GET/POST /admin/*`, `/moderation/*`, `/api/audit/*`, `/api/analytics/*` → Moderation
- В Gateway или в каждом сервисе: проверка JWT (если не в Gateway — каждый сервис сам валидирует токен).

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
