# «Добро» — полная системная документация

**Версия документа:** 1.0  
**Назначение:** исчерпывающее описание структуры, работы и выбора решений проекта «Добро» для разработки и документации.

---

## Оглавление

1. [Обзор проекта](#1-обзор-проекта)
2. [Архитектура системы](#2-архитектура-системы)
3. [Стек технологий и обоснование выбора](#3-стек-технологий-и-обоснование-выбора)
4. [Структура репозитория](#4-структура-репозитория)
5. [Backend (NestJS)](#5-backend-nestjs)
6. [База данных (PostgreSQL, Prisma)](#6-база-данных-postgresql-prisma)
7. [ML-сервис (Python, FastAPI)](#7-ml-сервис-python-fastapi)
8. [Frontend (React, Vite)](#8-frontend-react-vite)
9. [API-слой и контракты](#9-api-слой-и-контракты)
10. [Аутентификация и авторизация](#10-аутентификация-и-авторизация)
11. [Ключевые пользовательские сценарии](#11-ключевые-пользовательские-сценарии)
12. [Конфигурация и переменные окружения](#12-конфигурация-и-переменные-окружения)
13. [Справочник файлов по папкам](#13-справочник-файлов-по-папкам)

---

## 1. Обзор проекта

### 1.1 Что такое «Добро»

**Добро** — платформа для волонтёрства: связь волонтёров с организаторами мероприятий и долгосрочных инициатив. Пользователи могут:

- **Волонтёры:** искать возможности (мероприятия, удалённые, долгосрочные), откликаться, вести учёт часов, получать рекомендации и достижения, оставлять отзывы.
- **Организаторы:** создавать возможности, управлять заявками и диалогами, верифицировать организации, вести inbox и статистику.
- **Администраторы и модераторы:** управлять пользователями, модерацией, настройками платформы, аудитом и аналитикой.

### 1.2 Основные сущности

| Сущность | Описание |
|----------|----------|
| **User** | Пользователь (роль: GUEST, VOLUNTEER, ORGANIZER, ADMIN, MODERATOR). |
| **Organization** | Организация; к ней привязаны возможности и команда (org_members). |
| **Opportunity** | Возможность (мероприятие/вакансия): заголовок, описание, категория, место, дата, тип (Event/Remote/Long-term). |
| **Application** | Заявка волонтёра на возможность (статус: PENDING, APPROVED, REJECTED, COMPLETED). |
| **Conversation** | Диалог по заявке (волонтёр ↔ организатор). |
| **Review** | Отзыв волонтёра об участии (рейтинг, текст, ML-анализ тональности). |

### 1.3 Цели документа

- Дать полную картину: что где лежит и как связано.
- Объяснить, **почему** выбран тот или иной подход (REST vs RPC, BERT vs TF-IDF, Zustand и т.д.).
- Служить единым источником правды для онбординга и написания другой документации.

---

## 2. Архитектура системы

### 2.1 Высокоуровневая схема

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           FRONTEND (SPA)                                 │
│  React + Vite + Zustand + React Router + Tailwind + i18n                 │
│  Режимы: mock (константы) | http (REST + RPC к backend)                  │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │
                    VITE_API_MODE=http → Base URL (e.g. http://localhost:3001)
                                    │
┌───────────────────────────────────▼─────────────────────────────────────┐
│                         BACKEND (NestJS)                                 │
│  REST: /auth, /users, /opportunities, /applications, /conversations,     │
│        /reviews, /admin, /moderation, /health, ...                        │
│  RPC (legacy): POST /api/<methodName> — список методов см. ARCHITECTURE  │
│  WebSocket: ChatGateway (сообщения в реальном времени)                    │
└───────────────────────────────────┬─────────────────────────────────────┘
                    │                                    │
        DATABASE_URL (PostgreSQL)              ML_SERVICE_URL (optional)
                    │                                    │
┌───────────────────▼──────────────────┐   ┌────────────▼──────────────────┐
│  PostgreSQL + Prisma                 │   │  ML-SERVICE (Python, FastAPI)  │
│  users, opportunities, applications,  │   │  /recommend, /hybrid-recommend,│
│  conversations, reviews, ...         │   │  /match, /sentiment/*, /health │
└──────────────────────────────────────┘   └────────────────────────────────┘
```

### 2.2 Почему три части (Frontend, Backend, ML)

- **Frontend** — отдельное SPA: можно раздавать статику с CDN, кешировать, разрабатывать без бэкенда (mock).
- **Backend** — единая точка входа для бизнес-логики, БД, прав доступа и интеграций (в т.ч. с ML).
- **ML-сервис** — вынесен в отдельный процесс, чтобы:
  - использовать Python (scikit-learn, transformers, numpy);
  - масштабировать и перезапускать ML независимо;
  - при падении ML бэкенд продолжает работать (fallback: правила, TF-IDF, рейтинг).

### 2.3 REST и RPC

- **REST** — основной способ общения фронта с бэкендом: семантичные URL, методы HTTP, удобно кешировать и документировать.
- **RPC** (`POST /api/listRecommendations`, `POST /api/listOpportunities` и др.) — legacy для совместимости со старым клиентом; по мере миграции методы дублируются REST-эндпоинтами, RPC помечаются как deprecated и затем удаляются. Подробная таблица RPC ↔ REST — в разделе 38.

---

## 3. Стек технологий и обоснование выбора

### 3.1 Frontend

| Технология | Зачем |
|------------|--------|
| **React 18** | Компонентная модель, экосистема, предсказуемое обновление UI. |
| **Vite** | Быстрый dev-сервер и сборка (ESM, HMR). |
| **TypeScript** | Типобезопасность, автодополнение, меньше ошибок в рантайме. |
| **Zustand** | Лёгкий глобальный стейт без провайдеров; достаточно для текущего масштаба (без Redux). |
| **React Router (HashRouter)** | Маршрутизация; Hash — чтобы работало на статичном хостинге без настройки сервера. |
| **Tailwind CSS** | Утилитарные классы, быстрый UI, единый дизайн без отдельного UI-кита. |
| **Framer Motion** | Анимации и переходы между страницами. |
| **i18next** | Локализация (ru/en); ключи в коде, строки в `locales/ru.json`, `locales/en.json`. |
| **Lucide React** | Иконки (единый стиль, tree-shaking). |

### 3.2 Backend

| Технология | Зачем |
|------------|--------|
| **NestJS** | Структура по модулям, DI, guards, pipes; удобно масштабировать и тестировать. |
| **Prisma** | Типобезопасный доступ к PostgreSQL, миграции, один клиент на всё приложение. |
| **PostgreSQL** | Надёжная реляционная БД, JSONB для гибких полей (settings, form_payload, aspects). |
| **Redis** (опционально) | Кеш, сессии, throttling (rate limit); при отсутствии REDIS_URL часть функций отключается. |
| **JWT (access + refresh)** | Stateless авторизация; refresh-токен хранится в БД (инвалидация при logout). |
| **Helmet** | Заголовки безопасности HTTP. |
| **class-validator / class-transformer** | Валидация DTO и преобразование входящих данных. |

### 3.3 ML-сервис

| Технология | Зачем |
|------------|--------|
| **Python 3.11** | Удобная экосистема для ML (numpy, scikit-learn, transformers). |
| **FastAPI** | Быстрый API, автоматическая валидация (Pydantic), асинхронность при необходимости. |
| **scikit-learn** | TF-IDF, cosine_similarity, SVD для коллаборативной фильтрации. |
| **transformers + torch** | Опциональный BERT (rubert-tiny2) для семантического сходства; по умолчанию включён, отключается через USE_BERT=false. |
| **Pydantic** | Модели запросов/ответов и валидация. |

### 3.4 Инфраструктура и инструменты

- **Docker** — контейнеризация backend, frontend, ml-service, postgres, redis (см. deploy/ и docker-compose при наличии).
- **ESLint + TypeScript** — линтинг и проверка типов в одном прогоне.
- **Vitest** — юнит-тесты фронта; **Jest** — тесты бэкенда; **Playwright** — e2e при необходимости.

---

## 4. Структура репозитория

```
volunex/
├── .github/                # CI/CD (workflows)
├── api/                    # Слой API между фронтом и бэкендом
│   ├── client.ts           # Реализация клиента (HTTP или mock)
│   ├── contracts.ts        # Типы запросов/ответов (контракты)
│   ├── errors.ts           # ApiError и коды ошибок
│   ├── mock.ts             # Мок-реализации для оффлайна/тестов
│   └── index.ts
├── backend/                # NestJS-приложение
│   ├── prisma/
│   │   ├── schema.prisma   # Схема БД
│   │   ├── seed.ts         # Сид (тестовый админ и др.)
│   │   └── migrations/     # SQL-миграции
│   ├── src/
│   │   ├── main.ts         # Точка входа
│   │   ├── app.module.ts   # Корневой модуль
│   │   ├── config/         # env.validation.ts
│   │   ├── common/         # Общая инфраструктура
│   │   │   ├── guards/     # JwtAuthGuard, RolesGuard, OptionalJwtGuard
│   │   │   ├── decorators/ # CurrentUser, Roles
│   │   │   ├── filters/    # HttpExceptionFilter
│   │   │   ├── strategies/ # JWT, refresh
│   │   │   ├── dto/        # pagination.dto и др.
│   │   │   ├── event-bus/  # EventBusModule
│   │   │   ├── metrics/    # metrics.controller, middleware
│   │   │   ├── observability/
│   │   │   ├── request-context/
│   │   │   └── logger/
│   │   └── modules/        # Доменные модули
│   │       ├── rpc-api.controller.ts   # Legacy RPC (POST /api/<methodName>)
│   │       ├── auth/       # Логин, регистрация, refresh, сброс пароля
│   │       ├── users/
│   │       ├── organizations/
│   │       ├── opportunities/
│   │       ├── applications/
│   │       ├── conversations/
│   │       ├── messages/
│   │       ├── chat/       # WebSocket
│   │       ├── reviews/
│   │       ├── recommendations/
│   │       ├── ml/         # MlService — вызовы к ML-сервису
│   │       ├── hours/
│   │       ├── badges/
│   │       ├── notifications/
│   │       ├── files/      # Presigned URL, confirm
│   │       ├── org-verification/
│   │       ├── moderation/
│   │       ├── admin/
│   │       ├── audit/
│   │       ├── analytics/
│   │       ├── export/     # ESG-экспорт
│   │       ├── mail/       # Nodemailer, сброс пароля
│   │       ├── health/
│   │       ├── bootstrap/
│   │       ├── prisma/     # PrismaService
│   │       └── redis/
│   ├── test/               # e2e (auth.e2e-spec.ts, metrics.e2e-spec.ts)
│   ├── package.json
│   ├── tsconfig.json
│   ├── eslint.config.js
│   └── .env.example
├── components/             # React-компоненты и страницы
│   ├── admin/              # AdminLayout, AdminPages, AdminOrgVerification, AbTestPage, VolunteerPicker
│   ├── map/                # MapPage, OpportunityMarker, ClusterMarker, OpportunityPopup, MapControls,
│   │                       # AddressSearch, UserLocationMarker, RadiusFilter, RadiusCircleLayer, FakeLocationPicker, MapStats
│   ├── reviews/            # ReviewForm, SentimentBadge
│   ├── ui/                 # Layouts, Button, Input, TextField, TextAreaField, SelectField, EmptyState, LinkButton,
│   │                       # Badge, NotificationCenter, FormError, PillTabs, ToggleSwitch, PageLoader, ErrorBoundary, toast, useModalA11y
│   ├── Landing.tsx
│   ├── Auth.tsx
│   ├── Dashboard.tsx
│   ├── Opportunities.tsx
│   ├── OpportunityDetails.tsx
│   ├── Apply.tsx
│   ├── CreateEvent.tsx
│   ├── Recommendations.tsx
│   ├── Messages.tsx
│   ├── ManageApplicants.tsx
│   ├── OrgInbox.tsx
│   ├── OrgTeam.tsx
│   ├── OrgVerification.tsx
│   ├── OrgStatsPage.tsx
│   ├── OrganizerFlowPage.tsx
│   ├── HoursCertificates.tsx
│   ├── AchievementsPage.tsx
│   ├── VolunteerCompleted.tsx
│   ├── VolunteerLeaderboard.tsx
│   ├── Moderation.tsx
│   ├── ModerationStatsPage.tsx
│   ├── ModerationMyActionsPage.tsx
│   ├── MyReportsPage.tsx
│   ├── ReportModal.tsx
│   ├── ProfilePublic.tsx
│   ├── ProfileMe.tsx
│   ├── Settings.tsx
│   ├── src/pages/onboarding/OnboardingWizard.tsx
│   ├── MapPage.tsx
│   ├── MyProjects.tsx
│   ├── TermsPage.tsx
│   ├── PrivacyPage.tsx
│   ├── Forbidden.tsx
│   ├── NotFound.tsx
│   └── SuspendedPage.tsx
├── config/                 # Конфиг карты и ролей
│   ├── mapStyle.ts         # MAP_STYLES, MAP_CONFIG
│   ├── markerConfig.ts     # CATEGORY_COLORS
│   └── roleAccess.ts       # ROLE_HOME_PATH, getHomePath, getFallbackPath
├── deploy/                 # Runbook, чеклисты деплоя
│   ├── README.md
│   ├── nginx.conf
│   ├── RUNBOOK-E2E.md
│   ├── RUNBOOK-OBSERVABILITY.md
│   ├── SECURITY-AUDIT.md
│   ├── SECURITY-CHECKLIST.md
│   ├── SERVER-CHECK.md
│   └── WHITELIST.md
├── docs/                   # Документация
│   ├── FULL-SYSTEM-DOCUMENTATION.md   # Вся система (разделы 1–50)
│   ├── DIPLOMA-THESIS-GUIDE.md        # Оформление диплома: цель, вклад, обзор, оценка
│   └── sitemap-viewer.html
├── e2e/                    # Playwright E2E (organizer-list.spec.ts, volunteer-apply.spec.ts и др.)
├── hooks/                  # useDebounce и др.
├── locales/                # ru.json, en.json для i18n
├── ml-service/             # Python ML-сервис
│   ├── app/
│   │   ├── main.py         # FastAPI app, эндпоинты
│   │   ├── models.py       # Pydantic
│   │   ├── recommender.py  # TF-IDF или BERT рекомендации
│   │   ├── hybrid_recommender.py
│   │   ├── collaborative_filter.py
│   │   ├── matcher.py      # Подбор кандидатов к возможности
│   │   ├── sentiment_analyzer.py
│   │   ├── bert_embedder.py
│   │   ├── health.py
│   │   └── __init__.py
│   ├── requirements.txt
│   ├── requirements-bert.txt
│   └── Dockerfile
├── public/                 # Статика (favicon и др.)
├── scripts/                # check-mock-sync.ts и др.
├── services/               # Геокодинг, роутинг (routingService.ts)
├── tests/                  # Юнит-тесты фронта (geo.test.ts и др.)
├── utils/                  # geo.ts (haversineKm), files.ts, apiError.ts
├── store.ts                # Zustand store (глобальное состояние)
├── types.ts                # Общие TypeScript-типы (User, Opportunity, …)
├── constants.ts            # Константы и мок-данные
├── App.tsx                 # Роутинг и корневой layout
├── index.html
├── index.tsx               # Точка входа React
├── vite.config.ts
├── tailwind.config.ts
├── vite-env.d.ts
├── playwright.config.ts
├── package.json
├── package-lock.json
├── docker-compose.yml
├── docker-compose.dev.yml
├── Dockerfile.frontend
├── README.md
├── AUDIT-SCORECARD.md
└── .gitignore
```

---

## 5. Backend (NestJS)

### 5.1 Точка входа и глобальные настройки

**Файл:** `backend/src/main.ts`

- Загрузка `.env` (сначала из папки backend, затем из cwd).
- `NestFactory.create(AppModule)`.
- Глобально: `ValidationPipe` (whitelist, transform), `HttpExceptionFilter`, Helmet, CORS.
- WebSocket: `IoAdapter` для Socket.IO (чат).
- Порт из `ConfigService` (по умолчанию 3001).
- При старте логируется URL сервера.

**Файл:** `backend/src/modules/app.module.ts`

- Импортирует все доменные модули (Auth, Users, Opportunities, Applications, …), PrismaModule, RedisModule, ConfigModule, ThrottlerModule, ObservabilityModule, EventBusModule.
- Регистрирует глобально: `APP_FILTER` (HttpExceptionFilter), `APP_GUARD` (ThrottlerGuard).
- Единственный корневой контроллер — `RpcApiController` (legacy RPC). Остальные эндпоинты предоставляются самими модулями через свои контроллеры (REST).

### 5.2 Валидация окружения

**Файл:** `backend/src/config/env.validation.ts`

- Функция `validateEnv(env)` проверяет обязательные переменные: `PORT`, `NODE_ENV`, `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_TTL`, `JWT_REFRESH_TTL`.
- При отсутствии или неверном типе выбрасывается ошибка (старт приложения не произойдёт).
- Дополнительно в `out` попадают `CORS_ORIGIN` и нормализованный `PORT`.

### 5.3 Модули (кратко по назначению)

| Модуль | Путь | Назначение |
|--------|------|------------|
| **AuthModule** | modules/auth | Логин, регистрация, JWT access/refresh, сброс пароля; стратегии и guards. |
| **UsersModule** | modules/users | Профиль текущего пользователя (PATCH /users/me), получение пользователя по id. |
| **OrganizationsModule** | modules/organizations | CRUD организаций, участники (org_members), инвайты (org_invites), принятие инвайта. |
| **OpportunitiesModule** | modules/opportunities | CRUD возможностей, список с фильтрами и пагинацией (cursor), скрытие (admin). |
| **ApplicationsModule** | modules/applications | Отклик на возможность, отмена, смена статуса организатором; создание диалога при отклике. |
| **ConversationsModule** | modules/conversations | Список диалогов, один диалог; назначения на модераторов, мета, быстрые ответы. |
| **MessagesModule** | modules/messages | Отправка сообщения, список сообщений (cursor). |
| **ChatModule** | modules/chat | WebSocket (Socket.IO): комнаты по conversationId, типинг, доставка новых сообщений. |
| **ReviewsModule** | modules/reviews | Создание отзыва (POST /reviews), список отзывов по возможности, агрегат sentiment (GET .../sentiment). Вызов ML для анализа тональности. |
| **RecommendationsModule** | modules/recommendations | Рекомендации для волонтёра: сбор данных, вызов ML (hybrid-recommend + sentiment), применение sentimentBoost, возврат списка с причинами. |
| **MlModule** | modules/ml | Сервис-обёртка над HTTP-вызовами к ML: getRecommendations, getHybridRecommendations, getCandidateMatches, analyzeSentiment, getOpportunitySentiment. |
| **HoursModule** | modules/hours | Записи часов волонтёров, смена статуса организатором, генерация сертификатов. |
| **BadgesModule** | modules/badges | Бейджи и достижения пользователей (получение, отметка прочитанного). |
| **NotificationsModule** | modules/notifications | Создание/список уведомлений, отметка прочитанного; интеграция с WebSocket. |
| **FilesModule** | modules/files | Presigned URL для загрузки (S3), подтверждение вложения (entity_type, entity_id). |
| **OrgVerificationModule** | modules/org-verification | Заявки на верификацию организации (submit, set status админом). |
| **ModerationModule** | modules/moderation | Жалобы (reports), смена статуса, назначение, история. |
| **AdminModule** | modules/admin | Роли/статусы пользователей, настройки платформы, скрытие возможностей, аудит, аналитика, экспорт. |
| **AuditModule** | modules/audit | Запись аудит-событий (вызывается из других сервисов), чтение списка (админ). |
| **AnalyticsModule** | modules/analytics | Трекинг продуктовых событий, чтение событий (админ), A/B сравнение. |
| **ExportModule** | modules/export | Экспорт данных (например, заявки/часы по компании при FEATURE_ESG). |
| **HealthModule** | modules/health | GET /health (проверка БД, при наличии — Redis). |
| **BootstrapModule** | modules/bootstrap | Инициализация при старте (seed и т.п., если есть). |
| **PrismaModule** | modules/prisma | Глобальный PrismaService (singleton). |
| **RedisModule** | modules/redis | Подключение к Redis (если REDIS_URL задан). |

### 5.4 Общие элементы (common/)

- **Guards:** `JwtAuthGuard` (требует валидный JWT), `OptionalJwtGuard` (JWT опционален), `RolesGuard` (проверка роли по метаданным `@Roles()`).
- **Decorators:** `@CurrentUser()` — достаёт user из request (после JWT), `@Roles(UserRole.ADMIN, …)` — список разрешённых ролей.
- **Filters:** `HttpExceptionFilter` — приводит исключения к единому формату ответа (code, message), совместимому с фронтовым ApiError.
- **Strategies:** JWT strategy (access token), refresh strategy (refresh token).
- **Logger, metrics, observability, request-context** — логирование, метрики, сквозной контекст запроса.

### 5.5 RPC-контроллер

**Файл:** `backend/src/modules/rpc-api.controller.ts`

- Маршрут: `POST /api/<methodName>`.
- Тело запроса — JSON с параметрами метода.
- Авторизация через JWT там, где нужно; часть методов доступна только определённым ролям.
- Каждый метод делегирует в соответствующий сервис (RecommendationsService.list, ApplicationsService.list, и т.д.) и возвращает данные в формате, ожидаемом фронтом (см. api/contracts.ts).
- Используется фронтом в режиме `VITE_API_MODE=http`, когда метод ещё не переведён на прямой REST. Таблица соответствия RPC ↔ REST — в разделе 38.

---

## 6. База данных (PostgreSQL, Prisma)

### 6.1 Роль Prisma

- **schema.prisma** описывает все таблицы, связи и enum.
- **Миграции** хранятся в `backend/prisma/migrations/`; применение: `npx prisma migrate dev` (dev) или `migrate deploy` (prod).
- **Prisma Client** генерируется по схеме (`npx prisma generate`); используется в сервисах через `PrismaService` (инжектируется в модули).

### 6.2 Основные модели (кратко)

| Модель | Назначение |
|--------|------------|
| **User** | id, email, name, role, status, avatar, skills, bio, city, settings, … |
| **Organization** | id, name, type, address, contact_*; связь с opportunities, org_members. |
| **OrgMember** | organizationId, userId, role (OWNER, MANAGER, …); уникальность (organizationId, userId). |
| **OrgInvite** | organizationId, email, role, token, status; принятие по ссылке /join/:token. |
| **Opportunity** | title, organizerId, organizationId, location, geo, date, type, description, category, spotsTotal/spotsFilled, tags, isHidden, isClosed, isArchived, … |
| **Application** | opportunityId, volunteerId, status, method, form_payload; связь с Conversation. |
| **Conversation** | applicationId, volunteerId, organizerId, opportunityId; связь с Message. |
| **Message** | conversationId, senderId, text, timestamp, isSystem, attachments. |
| **Review** | authorId, opportunityId, targetId, targetType, rating, text; ML-поля: sentimentLabel, sentimentScore, emotions, aspects, analyzedAt. |
| **ModerationReport** | targetType, targetId, status, assignee, history. |
| **HourEntry** | volunteerId, opportunityId, date, hours, status, reviewerNote. |
| **Certificate** | привязка к пользователю и периоду для генерации сертификатов. |
| **Notification** | userId, type, title, body, link, read. |
| **AuditEvent** | actorId, action, targetType, targetId, details. |
| **ProductEvent** | имя события, actorId, occurredAt, props (аналитика). |
| **Badge, UserBadge** | достижения и их выдача пользователям. |
| **PlatformSettings** | ключ-значение глобальных настроек. |

Полное описание полей и индексов — в разделе 40 и в самом `backend/prisma/schema.prisma`.

### 6.3 Важные связи

- У одной **Opportunity** много **Application**; у каждой заявки один **Conversation**.
- **Review** связан с **User** (author) и **Opportunity**; уникальность (authorId, opportunityId) — один отзыв на пару пользователь–возможность.
- **OrgMember** и **OrgInvite** связывают пользователей с организациями; возможности принадлежат организации и организатору (User).

---

## 7. ML-сервис (Python, FastAPI)

### 7.1 Назначение

- **Рекомендации** возможностей для волонтёра (по тексту профиля и возможностей + коллаборативная фильтрация + правила).
- **Подбор кандидатов** к возможности (матчинг по тексту заявок/профилей).
- **Анализ тональности** отзывов (русский язык): sentiment, эмоции, аспекты; агрегат по возможности и sentimentBoost для рекомендаций.

### 7.2 Эндпоинты

| Метод | Путь | Назначение |
|-------|------|------------|
| POST | /recommend | Классические рекомендации по тексту (TF-IDF или BERT + cosine). |
| POST | /match | Подбор кандидатов к одной возможности (TF-IDF + cosine). |
| POST | /cf-recommend | Только коллаборативная фильтрация (SVD). |
| POST | /hybrid-recommend | Гибрид: BERT/TF-IDF (0.4) + CF (0.4) + правила (0.2); основной продакшен-эндпоинт. |
| POST | /sentiment/analyze | Анализ тональности списка отзывов (batch). |
| POST | /sentiment/opportunity | Агрегат sentiment по возможности + sentimentBoost. |
| GET | /sentiment/demo | Демо на захардкоженных отзывах. |
| GET | /algorithms | Описание всех алгоритмов. |
| GET | /model-info | Метаданные сервиса и моделей (в т.ч. активен ли BERT). |
| GET | /health | Health-check. |

### 7.3 Алгоритмы

**Текстовое сходство (recommender.py, matcher.py):**

- По умолчанию: **TF-IDF** (ngram_range 1–2, sublinear_tf) + **cosine similarity**. Доп. буст по совпадению города.
- При `USE_BERT=true` и успешной загрузке модели: **cointegrated/rubert-tiny2** (эмбеддинги + mean pooling), затем cosine. Иначе — TF-IDF.

**Коллаборативная фильтрация (collaborative_filter.py):**

- **SVD** (matrix factorization), n_factors=20. Вход: матрица взаимодействий (userId, opportunityId, weight). Используется только при достаточном числе взаимодействий (порог задаётся на стороне бэкенда, например 10+).

**Гибрид (hybrid_recommender.py):**

- Объединяет: BERT/TF-IDF score, CF score, rule score (город, категория). Веса по умолчанию 0.4 / 0.4 / 0.2. Формирует причины (reasons) и метку алгоритма (hybrid, bert_only, cf_only, rules_only).

**Sentiment (sentiment_analyzer.py):**

- Лексиконы русских слов (позитив/негатив), учёт отрицаний и усилений, разбиение по аспектам (организация, коммуникация, команда, задачи, результат) и эмоциям. Учитывается рейтинг 1–5. Результат: sentiment (positive/neutral/negative), score 0–1, emotions, aspects. Агрегат по возможности даёт overallScore, label, sentimentBoost (до +0.15 к итоговому score в рекомендациях).

### 7.4 Зависимости и BERT

- **requirements.txt:** fastapi, uvicorn, scikit-learn, pandas, numpy, pydantic, torch, transformers (BERT опционален по поведению: при отсутствии torch/transformers или при USE_BERT=false используется только TF-IDF).
- **requirements-bert.txt:** только torch и transformers (удобно ставить отдельно).
- Модель rubert-tiny2 при первом запросе с включённым BERT скачивается с Hugging Face; нужен доступ в интернет и корректные SSL-сертификаты.

---

## 8. Frontend (React, Vite)

### 8.1 Точки входа

- **index.html** — подключает `index.tsx` как ESM.
- **index.tsx** — инициализация i18n, затем динамический импорт `App`, рендер в `ReactDOM.createRoot(root)`.
- **App.tsx** — обёрнут в `HashRouter`; внутри — Navbar, ToastViewport, ErrorBoundary, Suspense (PageLoader), Routes. Роуты заданы через `Route` из react-router-dom; для защищённых маршрутов используются `ProtectedRoute` и `RoleRoute`.

### 8.2 Роутинг и роли

- **ProtectedRoute:** требуется авторизация; иначе редирект на /login; при статусе SUSPENDED/DELETED — на /suspended.
- **RoleRoute:** требуется авторизация + одна из переданных ролей (`allow`); иначе редирект на `/403` или `fallbackTo`.

Основные маршруты:

- `/` — лендинг.
- `/opportunities`, `/opportunities/:id` — каталог и карточка возможности.
- `/opportunities/:id/apply` — форма отклика (VOLUNTEER).
- `/map` — карта возможностей.
- `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/suspended` — авторизация.
- `/app` — дашборд волонтёра; `/app/completed`, `/app/leaderboard` — доп. страницы волонтёра.
- `/org`, `/org/flow`, `/org/opportunities/:id/applicants`, `/org/team`, `/org/inbox`, `/org/verification`, `/org/stats` — зона организатора.
- `/admin/*` — админка (users, moderation, org-verification, settings, audit, analytics, ab-test, export).
- `/moderator` — редирект на /moderation; `/moderation`, `/moderation/stats`, `/moderation/my-actions` — модерация.
- `/my-reports`, `/hours`, `/achievements`, `/recommendations`, `/settings`, `/me`, `/create-event`, `/org/opportunities/:id/edit`, `/my-projects`, `/my-applications`, `/my-initiatives`, `/messages`, `/join/:token`, `/403`, `*` (404).

### 8.3 Глобальное состояние (Zustand)

**Файл:** `store.ts`

- Один store: текущий пользователь, флаг загрузки, ошибка авторизации, локаль; списки users, opportunities, applications, conversations, orgMembers, orgInvites, orgConversationMetas, moderationReports, hourEntries, certificates, auditEvents, productEvents, platformSettings, notifications, reviews, newBadgeCount.
- Методы: login, register, logout, listOpportunities, listRecommendations, createReview, loadOpportunitySentiment, applyToOpportunity, listApplications, setApplicationStatus, sendMessage, создание/обновление возможностей, инвайты, модерация, часы, сертификаты, админ-действия (роли, статусы, настройки, видимость возможностей), уведомления, trackEvent и др.
- Режим работы определяется **VITE_API_MODE**: `mock` — вызовы идут в api/mock.ts (константы из constants); `http` — в api/client.ts (HTTP к backend + при необходимости RPC). Токен хранится в localStorage (или через getStoredToken/setAuthToken в api/client).

### 8.4 Типы и константы

- **types.ts** — общие типы (User, Opportunity, Application, Conversation, Message, Review, UserRole, ApplicationStatus, и т.д.), совместимые с бэкендом и контрактами.
- **constants.ts** — константы и мок-данные (пользователи, возможности, заявки, диалоги и т.д.) для режима mock.

### 8.5 Компоненты

- **components/ui/** — кнопки, поля, layout (Navbar, Footer, PageContainer), ErrorBoundary, PageLoader, ToastViewport, EmptyState, модалки и т.д.
- **components/admin/** — layout админки и страницы (пользователи, модерация, верификация, настройки, аудит, аналитика, A/B, экспорт).
- **components/map/** — карта, маркеры, кластеры, поиск адреса, фильтр по радиусу.
- **components/reviews/** — форма отзыва (ReviewForm), бейдж тональности (SentimentBadge).
- Остальные компоненты в `components/*.tsx` — страницы (Landing, Auth, Dashboard, Opportunities, OpportunityDetails, Apply, Messages, Moderation, HoursCertificates, Recommendations, Settings, ProfilePublic, ProfileMe, OrgInbox, OrgVerification, и т.д.). Страницы подгружаются лениво через `React.lazy`.

---

## 9. API-слой и контракты

### 9.1 Назначение

- Единая точка вызова бэкенда и моков; фронт не знает, идёт запрос в сеть или в мок.
- Контракты (типы запросов/ответов) задают форму данных между фронтом и бэкендом; при смене бэкенда достаточно привести ответы к контрактам.

### 9.2 Файлы

- **contracts.ts** — типы: ListOpportunitiesRequest/Result, ListRecommendationsResult, CreateReviewRequest/Result, OpportunitySentiment, ApplyToOpportunityRequest/Result, и т.д.; ApiSnapshot для моков.
- **client.ts** — интерфейс ApiClient (все методы приложения); две реализации: createMockClient() (использует mock.ts) и createHttpClient() (REST + RPC, токен в заголовке). Выбор по VITE_API_MODE. Также: setAuthToken, getAuthToken, setOnUnauthorized (callback при 401), logoutFromServer.
- **errors.ts** — класс ApiError (message, code, details); коды: UNAUTHORIZED, FORBIDDEN, NOT_FOUND, CONFLICT, VALIDATION, NETWORK, UNKNOWN.
- **mock.ts** — функции mockListOpportunities, mockListRecommendations, mockCreateReview, mockGetOpportunitySentiment, mockApplyToOpportunity, и т.д.; работают с ApiSnapshot (users, opportunities, applications, …) и возвращают данные в формате контрактов.

### 9.3 Как вызывается API из store

- Store вызывает `getApiClient()` и затем нужный метод, например `api.listRecommendations(snapshot, currentUser, req)`. В режиме http snapshot может не использоваться; в режиме mock snapshot — текущее состояние store (get()). Ответ разбирается в store и кладётся в состояние или возвращается как результат промиса (ok: true/false, result/error).

---

## 10. Аутентификация и авторизация

### 10.1 Поток входа

- Пользователь вводит email/пароль на фронте → POST /auth/login (или RPC, если ещё не мигрировано).
- Backend проверяет учётные данные, при успехе возвращает accessToken, refreshToken, expiresIn.
- Frontend сохраняет токены (api/client: setAuthToken, setRefreshToken), текущего пользователя store получает из ответа или из GET /users/me и кладёт в currentUser.
- При последующих запросах в заголовок добавляется `Authorization: Bearer <accessToken>`.

### 10.2 Refresh

- При истечении access token клиент может отправить refresh token (POST /auth/refresh или аналог); backend выдаёт новую пару токенов. Логика может быть в api/client или в перехватчике ответов при 401.
- При 401 вызывается onUnauthorized (например, logout и редирект на /login).

### 10.3 Роли и доступ

- **GUEST** — до входа; часть страниц доступна (лендинг, каталог, карта, условия).
- **VOLUNTEER** — волонтёр: дашборд, отклики, мои заявки, часы, достижения, рекомендации, отзывы, сообщения.
- **ORGANIZER** — организатор: дашборд орги, создание/редактирование возможностей, заявки, inbox, команда, верификация организации, статистика.
- **MODERATOR** — модерация жалоб, статистика модерации, мои действия.
- **ADMIN** — всё выше + админка: пользователи, роли/статусы, настройки платформы, скрытие возможностей, аудит, аналитика, экспорт, верификация организаций.

Проверка на бэкенде: guards (JwtAuthGuard, RolesGuard) и декораторы @Roles(); на фронте — RoleRoute и проверки currentUser.role в компонентах.

---

## 11. Ключевые пользовательские сценарии

### 11.1 Рекомендации для волонтёра

1. Волонтёр заходит на /recommendations (после входа).
2. Frontend вызывает listRecommendations(limit) из store.
3. Store вызывает api.listRecommendations (в http — RPC POST /api/listRecommendations).
4. Backend (RecommendationsService.list): собирает профиль волонтёра (город, категории, навыки из заявок и профиля), список возможностей (без уже откликнутых), список взаимодействий (applications → веса по статусу). Вызывает MlService.getHybridRecommendations (POST /hybrid-recommend). Для каждой возможности из топа запрашивает отзывы и MlService.getOpportunitySentiment; применяет sentimentBoost к итоговому score. Сортирует по score, возвращает список с reason, mlScore, mlReasons, bertScore, cfScore, sentimentBoost.
5. Frontend отображает карточки с причинами и индикатором «+N% за отзывы» при sentimentBoost > 0.

### 11.2 Отклик и диалог

1. Волонтёр нажимает «Откликнуться» на карточке возможности или переходит на /opportunities/:id/apply.
2. Frontend вызывает applyToOpportunity(opportunityId) или applyToOpportunityWithForm(opportunityId, form).
3. Backend создаёт Application (PENDING), при необходимости создаёт Conversation, возвращает успех или ошибку (например, уже откликался).
4. Организатор видит заявку в inbox; может одобрить/отклонить. При одобрении статус Application → APPROVED; волонтёр и организатор общаются в диалоге (Messages + при необходимости WebSocket Chat).

### 11.3 Отзыв и sentiment

1. Волонтёр, участвовавший в возможности (статус заявки APPROVED или COMPLETED), на странице возможности видит форму отзыва (ReviewForm).
2. Отправка: рейтинг 1–5 и опционально текст. Frontend вызывает createReview({ opportunityId, rating, text }) из store.
3. Backend (ReviewsService.createReview): upsert Review (authorId, opportunityId, targetId=organizationId, targetType=ORGANIZATION), затем в фоне вызывает MlService.analyzeSentiment и обновляет в Review поля sentimentLabel, sentimentScore, emotions, aspects, analyzedAt.
4. На странице возможности подгружается loadOpportunitySentiment(opportunityId); отображается SentimentBadge (общий тон, количество отзывов). В рекомендациях для возможностей с хорошими отзывами показывается буст (sentimentBoost).

### 11.4 Создание возможности организатором

1. Организатор заходит на /create-event или /org/opportunities/:id/edit.
2. Заполняет форму (title, description, category, location, date, type, spotsTotal, image, tags и т.д.).
3. Frontend вызывает createOpportunity или updateOpportunity через store.
4. Backend проверяет роль, создаёт/обновляет запись Opportunity (organizerId, organizationId из контекста пользователя/организации).

---

## 12. Конфигурация и переменные окружения

### 12.1 Backend

- **PORT** — порт сервера (по умолчанию 3001).
- **NODE_ENV** — development | production.
- **DATABASE_URL** — строка подключения PostgreSQL.
- **JWT_ACCESS_SECRET**, **JWT_REFRESH_SECRET** — секреты для подписи токенов.
- **JWT_ACCESS_TTL**, **JWT_REFRESH_TTL** — время жизни токенов.
- **CORS_ORIGIN** — разрешённые origin для CORS (в prod не должно быть *).
- **REDIS_URL** (опционально) — для Redis (throttling, кеш).
- **ML_SERVICE_URL** — URL ML-сервиса (например http://localhost:8000 или http://ml-service:8000 в Docker).
- **FEATURE_ESG** (опционально) — включение ESG/Company и экспорта по компаниям.

Полный список и валидация — в backend/src/config/env.validation.ts и в .env.example в backend.

### 12.2 Frontend

- **VITE_API_MODE** — `mock` | `http`. При `http` запросы идут на бэкенд.
- **VITE_API_BASE_URL** — базовый URL бэкенда (например http://localhost:3001). Используется для REST и RPC.

### 12.3 ML-сервис

- **USE_BERT** — `true` (по умолчанию) | `false`. При true и установленных torch/transformers подгружается rubert-tiny2 для эмбеддингов; иначе — TF-IDF.
- **ALLOWED_ORIGIN** — CORS (по умолчанию *).
- **PORT** — порт uvicorn (по умолчанию 8000).

---

## 13. Справочник файлов по папкам

Ниже — краткое назначение ключевых файлов. Не перечислены все вложенные файлы (например, каждый компонент страницы), но даны ориентиры.

### 13.1 Корень проекта

| Файл | Назначение |
|------|------------|
| package.json | Зависимости и скрипты фронта (dev, build, test, lint, test:e2e). |
| vite.config.ts | Конфиг Vite: алиасы, порт, manualChunks, плагины. |
| tsconfig.json | Настройки TypeScript для фронта. |
| tailwind.config.ts | Конфиг Tailwind. |
| index.html | HTML-оболочка, подключение index.tsx. |
| index.tsx | Точка входа: i18n, импорт App, рендер. |
| App.tsx | Роутинг, Navbar, Footer, ProtectedRoute/RoleRoute, lazy-страницы. |
| store.ts | Zustand store: состояние и все экшены приложения. |
| types.ts | Общие типы (User, Opportunity, Application, …). |
| constants.ts | Константы и мок-данные. |
| i18n.ts | Настройка i18next, загрузка ru/en. |

### 13.2 api/

| Файл | Назначение |
|------|------------|
| contracts.ts | Типы запросов/ответов (контракты API). |
| client.ts | Реализация API-клиента (mock и HTTP), работа с токенами и 401. |
| errors.ts | ApiError и коды ошибок. |
| mock.ts | Мок-реализации всех методов API. |
| index.ts | Реэкспорт. |

### 13.3 backend/src/

| Файл/папка | Назначение |
|------------|------------|
| main.ts | Bootstrap NestJS, глобальные pipe/filter, CORS, WebSocket, порт. |
| config/env.validation.ts | Валидация обязательных env. |
| common/guards/ | JwtAuthGuard, OptionalJwtGuard, RolesGuard. |
| common/decorators/ | CurrentUser, Roles. |
| common/filters/ | HttpExceptionFilter. |
| common/strategies/ | JWT, refresh. |
| modules/app.module.ts | Импорт всех модулей и глобальных провайдеров. |
| modules/rpc-api.controller.ts | Legacy RPC: POST /api/<methodName>. |
| modules/auth/ | Контроллеры/сервисы логина, регистрации, refresh, сброса пароля. |
| modules/users/ | PATCH /users/me, получение пользователя. |
| modules/opportunities/ | CRUD и список возможностей. |
| modules/applications/ | Отклик, отмена, смена статуса. |
| modules/conversations/ | Список диалогов, один диалог, назначения, мета. |
| modules/messages/ | Отправка и список сообщений. |
| modules/reviews/ | Создание отзыва, список отзывов, sentiment по возможности. |
| modules/recommendations/ | Рекомендации (вызов ML, sentiment boost). |
| modules/ml/ | MlService: HTTP-вызовы к ML-сервису. |
| modules/prisma/ | PrismaService. |
| modules/health/ | GET /health. |
| modules/admin/ | Пользователи, настройки, модерация, аудит, аналитика, экспорт. |
| modules/moderation/ | Жалобы, статусы, назначение. |
| … (остальные модули см. раздел 5.3) | |

### 13.4 backend/prisma/

| Файл | Назначение |
|------|------------|
| schema.prisma | Полная схема БД: enum, модели, связи, индексы. |
| migrations/ | SQL-миграции. |

### 13.5 ml-service/app/

| Файл | Назначение |
|------|------------|
| main.py | FastAPI app, CORS, регистрация всех эндпоинтов и роутеров. |
| models.py | Pydantic-модели запросов/ответов. |
| recommender.py | Рекомендации по тексту (TF-IDF или BERT + cosine). |
| hybrid_recommender.py | Гибрид BERT/TF-IDF + CF + правила. |
| collaborative_filter.py | SVD коллаборативная фильтрация. |
| matcher.py | Подбор кандидатов к возможности. |
| sentiment_analyzer.py | Анализ тональности отзывов (лексиконы, аспекты, эмоции). |
| bert_embedder.py | Опциональные BERT-эмбеддинги (rubert-tiny2). |
| health.py | Роутер GET /health. |

### 13.6 components/

| Папка/файл | Назначение |
|------------|------------|
| ui/ | Layouts (Navbar, Footer, PageContainer), Button, EmptyState, toast, ErrorBoundary, PageLoader, и др. |
| admin/ | AdminLayout, AdminPages (все подстраницы админки), AdminOrgVerification, AbTestPage. |
| map/ | MapPage, маркеры, кластеры, поиск, фильтры. |
| reviews/ | ReviewForm, SentimentBadge. |
| Landing.tsx | Лендинг. |
| Auth.tsx | Логин, регистрация, сброс пароля. |
| Dashboard.tsx | Дашборд волонтёра/организатора. |
| Opportunities.tsx | Каталог возможностей. |
| OpportunityDetails.tsx | Карточка возможности, отзывы, sentiment, форма отзыва. |
| Apply.tsx | Форма отклика. |
| Recommendations.tsx | Страница рекомендаций. |
| Messages.tsx | Список диалогов и чат. |
| Moderation.tsx | Модерация жалоб. |
| HoursCertificates.tsx | Часы и сертификаты. |
| … | Остальные страницы по имени соответствуют маршрутам в App.tsx. |

### 13.7 docs/

| Файл | Назначение |
|------|------------|
| FULL-SYSTEM-DOCUMENTATION.md | Этот документ (вся документация в разделах 1–50). |
| DIPLOMA-THESIS-GUIDE.md | Руководство по оформлению диплома: цель/вклад, обзор, обоснование решений, оценка (эксперименты/нагрузка/кейс). |
| Остальные в docs/ | sitemap-viewer.html и др.; deploy/ — README, runbooks, чеклисты. |

---

## ЧАСТЬ II — Детальное описание модулей и файлов

---

## 14. Backend: детальное описание модулей

### 14.1 AuthModule (modules/auth)

**Назначение:** вход, регистрация, JWT (access + refresh), сброс пароля.

**Ключевые файлы:**
- **auth.service.ts** — login (проверка пароля, выдача access + refresh), register (создание User, хеш пароля), refresh (обмен refresh на новую пару), invalidateRefresh (logout). Refresh-токены хранятся в БД (RefreshToken), при refresh проверяется хеш и статус пользователя (не SUSPENDED).
- **auth.controller.ts** — POST /auth/login, /auth/register, /auth/refresh, /auth/logout; POST /auth/forgot-password, /auth/reset-password (если реализованы).
- **strategies/jwt.strategy.ts** — извлечение payload из access token, загрузка user по id, присоединение к request.user.
- **guards/jwt-auth.guard.ts** — проверка наличия валидного JWT; иначе 401.

**Почему JWT + refresh:** Stateless access token уменьшает нагрузку на БД при каждом запросе; refresh даёт возможность отзывать сессии (инвалидация в БД) и не хранить пароли в токенах.

---

### 14.2 OpportunitiesModule (modules/opportunities)

**Назначение:** CRUD возможностей, список с фильтрами и пагинацией.

**opportunities.service.ts:**
- **list(query, role)** — фильтрация по q, category, type, organizerId; пагинация по cursor/limit; скрытые возможности (isHidden) видны только автору или админу. Возвращает PageResult<Opportunity>.
- **findById(id, role, userId)** — одна возможность; проверка видимости (isHidden).
- **create(userId, dto)** — создание Opportunity (organizerId=userId, organizationId из контекста пользователя/организации).
- **update(id, userId, dto)** — обновление; проверка прав (автор или админ).

**opportunities.controller.ts:** GET /opportunities (OptionalJwtGuard), GET /opportunities/:id, POST /opportunities (ORGANIZER), PATCH /opportunities/:id. DTO: CreateOpportunityDto, UpdateOpportunityDto, ListOpportunitiesQueryDto.

**Почему cursor-пагинация:** Стабильная работа при большом числе записей и при добавлении новых данных (в отличие от offset).

---

### 14.3 ApplicationsModule (modules/applications)

**Назначение:** отклики волонтёров, смена статуса организатором, связь с диалогом.

**applications.service.ts:**
- **apply(volunteerId, opportunityId, method?, form?)** — проверка дубликата заявки; создание Application (PENDING); создание Conversation и первого системного сообщения (если нужно). Может вызывать ML (match) для подбора кандидатов — используется организатором при просмотре заявок.
- **cancel(applicationId, userId)** — отмена своей заявки (статус → отменён или удаление, в зависимости от схемы).
- **updateStatus(applicationId, status, userId)** — смена статуса (APPROVED, REJECTED, COMPLETED) организатором; может триггерить уведомление и системное сообщение в диалоге.

**applications.controller.ts:** POST /applications/opportunities/:opportunityId/apply, POST /applications/:id/cancel, PATCH /applications/:id/status; GET /applications (query: volunteerId, organizerId, opportunityId, status, limit, cursor).

**Почему одна заявка — один диалог:** Упрощает модель: один Conversation на Application, все сообщения в одном потоке.

---

### 14.4 ConversationsModule и MessagesModule

**conversations.service.ts:** list (по volunteerId/organizerId/opportunityId), getOne (с сообщениями и мета). Поддержка org_conversation_assignments (назначение диалога на модератора), org_conversation_meta (состояние, приоритет, внутренняя заметка), org_quick_replies.

**messages.service.ts:** send(conversationId, senderId, text, attachments?) — создание Message, сохранение вложений; list(conversationId, cursor, limit). Интеграция с ChatGateway: при новом сообщении можно эмитить событие в WebSocket для real-time обновления.

**Почему WebSocket отдельно:** REST для отправки/получения сообщений остаётся основным API; WebSocket используется для мгновенного отображения новых сообщений и типинга без постоянного опроса.

---

### 14.5 ReviewsModule (modules/reviews)

**reviews.service.ts:**
- **createReview({ userId, opportunityId, rating, text })** — получение opportunity (для organizationId); upsert Review по (authorId, opportunityId) с targetId=organizationId, targetType=ORGANIZATION. После сохранения асинхронно вызывается analyzeSentiment(reviewId): загрузка отзыва, вызов MlService.analyzeSentiment, обновление полей sentimentLabel, sentimentScore, emotions, aspects, analyzedAt.
- **getOpportunitySentiment(opportunityId)** — выбор всех отзывов по возможности с analyzedAt not null; вызов MlService.getOpportunitySentiment(opportunityId, reviews) для агрегата и sentimentBoost.
- **listOpportunityReviews(opportunityId)** — список отзывов с include author (id, name, avatar), orderBy createdAt desc.

**reviews.controller.ts:** POST /reviews (JwtAuthGuard, RolesGuard VOLUNTEER), GET /reviews/opportunity/:opportunityId, GET /reviews/opportunity/:opportunityId/sentiment.

**Почему fire-and-forget для sentiment:** Анализ тональности не блокирует ответ пользователю; при ошибке ML запись остаётся без ML-полей, можно повторить позже или показать только рейтинг.

---

### 14.6 RecommendationsModule (modules/recommendations)

**recommendations.service.ts:**
- **list(userId, limit)** — сбор appliedIds (куда уже откликался), preferredCategories из прошлых заявок, профиль волонтёра (city, bio, skills). Загрузка возможностей (opportunities.list), отбор не откликнутых и не скрытых. Формирование списка interactions из applications (volunteerId, opportunityId, weight по статусу). Вызов MlService.getHybridRecommendations(volunteer, opportunitiesForMl, interactions, topN). Построение hybridMap (opportunityId → finalScore, reasons, algorithm, bertScore, cfScore). Для каждой возможности из candidateOpps вычисляется rule reason (same category, near you). Сортировка по mlScore; обрезка до limit. Затем для топа: для каждого opportunityId загрузка reviews, вызов getOpportunitySentiment, запись sentimentBoost в sentimentMap. В ответе каждый элемент: opportunity, reason, mlScore (с учётом boost), mlReasons, mlAlgorithm, bertScore, cfScore, sentimentBoost.

**Почему гибрид:** Только текст (BERT/TF-IDF) не учитывает поведение других пользователей; только CF холодный старт и мало данных. Комбинация даёт устойчивые рекомендации при разном объёме данных.

---

### 14.7 MlModule (modules/ml)

**ml.service.ts** — только HTTP-клиент к ML-сервису:
- getRecommendations(payload) → POST /recommend
- getHybridRecommendations(payload) → POST /hybrid-recommend
- getCandidateMatches(payload) → POST /match
- analyzeSentiment({ text, rating }) → POST /sentiment/analyze (один отзыв в массиве), возврат data.results[0]; при ошибке fallback по рейтингу.
- getOpportunitySentiment(opportunityId, reviews) → POST /sentiment/opportunity; при ошибке fallback по среднему рейтингу.

Base URL из ConfigService (ML_SERVICE_URL). Таймауты 5–8 сек, при ошибке логирование и fallback где возможно.

---

## 15. ML-сервис: детальное описание файлов

### 15.1 main.py

- Подключение CORS (ALLOWED_ORIGIN), роутер health.
- Эндпоинты: POST /recommend, /match, /cf-recommend, /hybrid-recommend; GET /algorithms, /model-info; POST /sentiment/analyze, /sentiment/opportunity; GET /sentiment/demo.
- В /model-info вызывается bert_embedder.is_available() и в блок algorithms.bert подставляется строка про BERT или TF-IDF.

### 15.2 recommender.py

- **_build_volunteer_text(v)** — склейка city, categories, skills, bio в одну строку.
- **_build_opportunity_text(o)** — title, description, city, categories, skills.
- **_build_reasons(volunteer, opportunity, score)** — причины на русском: совпадение категорий/навыков, город, уровень текстового сходства.
- **recommend(volunteer, opportunities, top_n)** — если opportunities пусто, return []. Иначе сбор текстов, corpus = [volunteer_text] + opp_texts. Если volunteer_text пустой — возврат заглушки с советом заполнить профиль. Вызов _bert_similarities(volunteer_text, opp_texts); если None — TF-IDF (TfidfVectorizer min_df=1, ngram_range=(1,2), sublinear_tf), cosine_similarity. Буст +0.15 за совпадение города. argsort по убыванию, обрезка top_n, формирование RecommendationResult для каждого.

### 15.3 bert_embedder.py

- **_lazy_load()** — загрузка AutoTokenizer и AutoModel для cointegrated/rubert-tiny2, model.eval(). При ошибке (например нет torch) возвращает False.
- **is_available()** — проверка USE_BERT не false; вызов _lazy_load().
- **embed(texts)** — токенизация (padding, truncation, max_length=256), forward, mean pooling по attention_mask, L2-normalize, возврат numpy float32. При ошибке None.

### 15.4 hybrid_recommender.py

- **_rule_score(volunteer, opp)** — 0.5 за город, до 0.5 за пересечение категорий; итог min(1, score).
- **_build_hybrid_reasons(...)** — сбор причин из CF, BERT, правил; определение algorithm (hybrid, bert_only, cf_only, rules_only).
- **hybrid_recommend(volunteer, opportunities, interactions, top_n, weights)** — вызов bert_recommend (recommender.recommend) на всех opportunities; получение CF-оценок через CollaborativeFilter.recommend если interactions достаточно; для каждой возможности комбинация весов (bert, cf, rules), формирование HybridScore (opportunityId, title, finalScore, bertScore, cfScore, ruleScore, reasons, algorithm). Сортировка по finalScore, возврат top_n.

### 15.5 collaborative_filter.py

- **CollaborativeFilter(n_factors)** — SVD из scipy/sklearn (или собственная реализация на numpy). recommend(target_user_id, interactions, candidate_opp_ids, top_n): построение матрицы пользователь–возможность по interactions (weight), факторизация, предсказание оценок для target_user по candidate_opp_ids, возврат списка { opportunityId, score, confidence }.

### 15.6 matcher.py

- Аналогично recommender: тексты возможности и кандидатов (по заявкам/профилям), TF-IDF + cosine (или BERT при подключении). **match_candidates(opportunity, candidates)** — возврат списка MatchResult (applicationId, userId, score, reasons). Используется организатором при просмотре кандидатов к возможности.

### 15.7 sentiment_analyzer.py

- Лексиконы: POSITIVE_WORDS, NEGATIVE_WORDS, NEGATIONS, INTENSIFIERS, ASPECT_KEYWORDS, EMOTION_MAP (русский язык).
- **SentimentAnalyzer.analyze(text, rating)** — если есть текст — _analyze_text (токенизация, подсчёт pos/neg с учётом отрицаний и усилений); рейтинг 1–5 нормализуется в 0–1. Комбинация: при наличии и текста и рейтинга — 0.6*text + 0.4*rating; иначе один из них. Пороги: >=0.65 positive, <=0.35 negative, иначе neutral. _detect_emotions, _detect_aspects по ключевым словам; _build_summary — краткое текстовое резюме.
- **batch_analyze(reviews)** — вызов analyze для каждого элемента.
- **compute_opportunity_sentiment(results)** — средний score, label, reviewCount, positiveRatio, negativeRatio, topEmotions; в эндпоинте /sentiment/opportunity добавляется sentimentBoost = max(0, (overall - 0.5) * 0.3).

### 15.8 models.py

- Pydantic-модели: VolunteerProfile, OpportunityItem, RecommendRequest, RecommendationResult, RecommendResponse; для match: CandidateProfile, MatchRequest, MatchResult, MatchResponse; для CF и hybrid: InteractionRecord, CFScore, HybridScore, HybridRecommendRequest/Response; для sentiment: ReviewInput, SentimentAnalyzeRequest, SentimentScore, SentimentAnalyzeResponse, OpportunitySentimentRequest/Response. Все поля и типы согласованы с backend и frontend контрактами.

---

## 16. Frontend: детальное описание ключевых страниц и компонентов

### 16.1 Store (store.ts) — структура состояния и экшенов

**Состояние:**
- currentUser, isLoading, authError, locale.
- users, opportunities, applications, conversations, orgMembers, orgInvites, orgAssignments, orgQuickReplies, orgConversationMetas, orgVerifications, moderationReports, hourEntries, certificates, auditEvents, productEvents, platformSettings, notifications, reviews, newBadgeCount.

**Экшены (группы):**
- Auth: login, register, logout, requestPasswordReset, resetPassword, clearError, setLocale.
- Data: listOpportunities, loadOrganizerOpportunities, listRecommendations, createReview, loadOpportunitySentiment, listConversations, createOpportunity, updateOpportunity, applyToOpportunity, applyToOpportunityWithForm, cancelApplication, addOpportunity, updateUserSkills, updateCurrentUser, saveCurrentUser, ensureConversationForApplication, setApplicationStatus.
- Org: submitOrgVerification, setOrgVerificationStatus, createOrgInvite, revokeOrgInvite, acceptOrgInvite, updateOrgConversationMeta, loadOrgMembers, fetchOrgMembers.
- Moderation: setModerationStatus, assignModerationReport, addModerationReport, updateModerationSettings.
- Hours: addHourEntry, setHourEntryStatus, generateCertificate.
- Chat: sendMessage, updateApplicationStatusInChat, markConversationAsRead, markAllConversationsRead.
- Admin: setUserRole, setUserStatus, setOpportunityVisibility, updatePlatformSettings.
- Notifications: markNotificationRead, markAllNotificationsRead, getNewBadgeCount, markBadgesSeen.
- Analytics: trackEvent.

При вызове экшена store получает getApiClient() и текущий snapshot (get()); в http-режиме snapshot может не использоваться; в mock — передаётся в каждый метод API. Результат обрабатывается (ok/error), при успехе обновляется состояние (set) или возвращается в компонент.

### 16.2 Страница рекомендаций (Recommendations.tsx)

- Роль: VOLUNTEER (и другие по конфигу роута). Загрузка listRecommendations(limit) при монтировании (если есть currentUser). Состояние: items (список с opportunity, reason, mlScore, mlReasons, mlAlgorithm, bertScore, cfScore, sentimentBoost), isLoading, loaded. Отображение: карточки с причиной (t(reasonKey)), заголовком, категорией, ML-бейджами (совпадение %, алгоритм), при sentimentBoost > 0 — строка «+N% за отзывы», location, organization. Клик по карточке — переход на /opportunities/:id.

### 16.3 Страница возможности (OpportunityDetails.tsx)

- Параметр id из useParams. opportunity = useMemo из store.opportunities по id. myApplication — заявка текущего пользователя на эту возможность. organizerReviews — отзывы по организации (targetId === opportunity.organizerId, targetType ORGANIZATION). Загрузка loadOpportunitySentiment(opportunity.id) в useEffect; результат в state sentiment. canReview — волонтёр с заявкой APPROVED или COMPLETED. Блоки: скрыто/архив (для админа/автора), карточка с изображением, заголовок, мета (место, дата, заполненность), организатор и средний рейтинг по отзывам, ссылка на профиль организатора, кнопка «Пожаловаться», match result (если есть), sentiment badge (если sentiment загружен), форма отзыва (если canReview), описание, теги, боковая панель (прогресс заполнения, кнопка отклика или статус заявки). refetchSentiment вызывается после успешной отправки отзыва.

### 16.4 Форма отзыва (reviews/ReviewForm.tsx)

- Props: opportunityId, onSuccess. Локальный state: rating (1–5), hover (для подсветки звёзд), text, loading. createReview из store. submit: при rating вызывается createReview({ opportunityId, rating, text }); при ok — onSuccess() (родитель обновляет sentiment). UI: звёзды (клик/hover), textarea, кнопка «Отправить отзыв».

### 16.5 Бейдж тональности (reviews/SentimentBadge.tsx)

- Props: label (positive/neutral/negative/no_reviews), score, reviewCount, compact. Конфиг по label: иконка (TrendingUp/TrendingDown/Minus), цвета фона и текста. В compact — маленький бейдж с процентом; иначе — полная строка с подписью и количеством отзывов.

### 16.6 Карта (MapPage.tsx и components/map/)

- Загрузка возможностей (с гео); отображение на карте (библиотека карт — см. config/mapStyle.ts). Маркеры по opportunity; кластеризация при большом числе; попап при клике. Фильтры (категория, радиус). AddressSearch, UserLocationMarker — сервисы геокодинга и роутинга в services/.

### 16.7 Админка (admin/AdminLayout, AdminPages)

- AdminLayout — сайдбар с пунктами (users, moderation, org-verification, settings, audit, analytics, ab-test, export) и Outlet для вложенных роутов. AdminPages — один большой файл с секциями под каждую подстраницу: таблицы пользователей (роль, статус, действия), модерация жалоб, настройки модерации, верификация организаций, глобальные настройки платформы, аудит-лог, аналитика событий, A/B сравнение, экспорт. Вызовы API через store (setUserRole, setUserStatus, updatePlatformSettings, setOpportunityVisibility и т.д.).

---

## 17. Потоки данных (сводка)

### 17.1 Загрузка рекомендаций (от клика до отображения)

1. Пользователь открывает /recommendations.
2. Recommendations.tsx в useEffect вызывает listRecommendations({ limit: 12 }) из store.
3. store.listRecommendations вызывает api.listRecommendations(snapshot, currentUser, { limit: 12 }). В http — POST /api/listRecommendations с body { limit: 12 }, заголовок Authorization.
4. rpc-api.controller.listRecommendations проверяет user, вызывает recommendationsService.list(user.id, limit).
5. RecommendationsService собирает данные (применённые id, категории, профиль, возможности, interactions), вызывает mlService.getHybridRecommendations(...). Backend получает JSON от ML (recommendations). Затем для каждого id из топа — prisma.review.findMany, mlService.getOpportunitySentiment; строит sentimentMap; формирует ответ с sentimentBoost.
6. Ответ возвращается в store; store кладёт result.items в state items; компонент рендерит карточки.

### 17.2 Создание отзыва и обновление sentiment

1. Пользователь на странице возможности нажимает звёзды и/или вводит текст, жмёт «Отправить отзыв».
2. ReviewForm вызывает createReview({ opportunityId, rating, text }) из store.
3. store вызывает api.createReview(...). В http — POST /reviews с body { opportunityId, rating, text }, Authorization.
4. reviews.controller.createReview вызывает reviewsService.createReview({ userId: user.id, opportunityId, rating, text }).
5. ReviewsService делает upsert Review, затем в фоне analyzeSentiment(reviewId): загрузка review, mlService.analyzeSentiment({ text, rating }), prisma.review.update (sentimentLabel, sentimentScore, emotions, aspects, analyzedAt).
6. Ответ создания возвращается на фронт; store добавляет новый review в state.reviews (и при успехе вызывает onSuccess). OpportunityDetails в onSuccess вызывает refetchSentiment — loadOpportunitySentiment(opportunityId); GET /reviews/opportunity/:id/sentiment; ответ кладётся в state sentiment; SentimentBadge перерисовывается.

### 17.3 Отклик на возможность и создание диалога

1. Волонтёр на карточке возможности или на /opportunities/:id/apply нажимает отклик (one-click или форма).
2. store.applyToOpportunity(oppId) или applyToOpportunityWithForm(oppId, form). В http — POST /applications/opportunities/:opportunityId/apply (или аналог) с телом метода.
3. applications.service.apply создаёт Application, создаёт Conversation и первое системное сообщение (если логика предусмотрена).
4. Фронт обновляет applications в store (или перезапрашивает список); показывается «Вы откликнулись» и статус; появляется пункт в «Мои заявки» и в диалогах (/messages).

---

## 18. Переменные окружения (полная таблица)

| Переменная | Где | Обязательность | Описание |
|------------|-----|----------------|----------|
| PORT | backend | да | Порт HTTP-сервера (по умолчанию 3001). |
| NODE_ENV | backend | да | development / production. |
| DATABASE_URL | backend | да | Строка подключения PostgreSQL. |
| JWT_ACCESS_SECRET | backend | да | Секрет для подписи access token. |
| JWT_REFRESH_SECRET | backend | да | Секрет для подписи refresh token. |
| JWT_ACCESS_TTL | backend | да | Время жизни access token (например 15m). |
| JWT_REFRESH_TTL | backend | да | Время жизни refresh token (например 7d). |
| CORS_ORIGIN | backend | нет | Origin для CORS (* в dev). |
| REDIS_URL | backend | нет | Подключение Redis (throttling, кеш). |
| ML_SERVICE_URL | backend | нет | URL ML-сервиса (например http://localhost:8000). |
| FEATURE_ESG | backend | нет | Включение ESG и экспорта по компаниям. |
| VITE_API_MODE | frontend | нет | mock | http. |
| VITE_API_BASE_URL | frontend | нет | Базовый URL бэкенда при http. |
| USE_BERT | ml-service | нет | true | false — использовать BERT в рекомендациях. |
| ALLOWED_ORIGIN | ml-service | нет | CORS (по умолчанию *). |
| PORT | ml-service | нет | Порт uvicorn (8000). |

---

## 19. Запуск и развёртывание (кратко)

- **Backend:** cd backend && npm i && npx prisma generate && npx prisma migrate dev (при необходимости) && npm run start:dev. Требуется PostgreSQL с актуальной схемой.
- **Frontend:** npm i && npm run dev (Vite на порту 3000). Для работы с бэкендом: VITE_API_MODE=http, VITE_API_BASE_URL=http://localhost:3001.
- **ML-сервис:** cd ml-service && pip install -r requirements.txt && uvicorn app.main:app --reload --port 8000. Для BERT: USE_BERT=true (по умолчанию), при первом запросе скачается модель.
- **Проверка:** backend: npm run lint, npm run test; frontend: npm run lint, npm run test:run; ml-service: импорт app.main и вызов эндпоинтов или pytest при наличии.

---

## 20. Связанные документы

- **docs/ARCHITECTURE.md** — REST vs RPC, таблица соответствия методов.
- **docs/backend-architecture.md** — модули бэкенда, схема БД (фрагмент).
- **docs/database-schema-full.md** — полные таблицы и поля БД.
- **docs/ML-INTEGRATION-AUDIT.md** — чеклист интеграции ML.
- **docs/ROADMAP.md** — дорожная карта.
- **deploy/** — runbook, чеклисты безопасности и наблюдаемости.

---

## 21. Полная таблица маршрутов фронта (App.tsx)

| Путь | Компонент | Ограничение доступа |
|------|-----------|----------------------|
| / | LandingPage | Публично |
| /opportunities | OpportunitiesPage | Публично |
| /opportunities/:id | OpportunityDetailsPage | Публично |
| /opportunities/:id/apply | ApplyPage | RoleRoute: VOLUNTEER |
| /map | MapPage | Публично |
| /terms | TermsPage | Публично |
| /privacy | PrivacyPage | Публично |
| /profile/:id | ProfilePublicPage | Публично |
| /onboarding | OnboardingPage | RoleRoute: VOLUNTEER, ORGANIZER |
| /login | LoginPage | Публично |
| /signup | SignupPage | Публично |
| /forgot-password | ForgotPasswordPage | Публично |
| /reset-password | ResetPasswordPage | Публично |
| /suspended | SuspendedPage | Публично |
| /app | Dashboard | RoleRoute: VOLUNTEER |
| /app/completed | VolunteerCompletedPage | RoleRoute: VOLUNTEER |
| /app/leaderboard | VolunteerLeaderboardPage | RoleRoute: VOLUNTEER |
| /org | Dashboard | RoleRoute: ORGANIZER |
| /org/flow | OrganizerFlowPage | RoleRoute: ORGANIZER |
| /org/opportunities/:id/applicants | ManageApplicantsPage | RoleRoute: ORGANIZER |
| /org/team | OrgTeamPage | RoleRoute: ORGANIZER |
| /org/inbox | OrgInboxPage | RoleRoute: ORGANIZER |
| /admin/* | AdminLayout + вложенные | RoleRoute: ADMIN |
| /admin | AdminHomePage | — |
| /admin/users | AdminUsersPage | — |
| /admin/moderation | AdminModerationSection | — |
| /admin/moderation-settings | AdminModerationSettingsPage | — |
| /admin/org-verification | AdminOrgVerificationPage | — |
| /admin/settings | AdminSettingsPage | — |
| /admin/audit | AdminAuditPage | — |
| /admin/analytics | AdminAnalyticsPage | — |
| /admin/ab-test | AbTestPage | — |
| /admin/export | AdminExportPage | — |
| /moderator | Navigate to /moderation | RoleRoute: MODERATOR |
| /moderation | ModerationPage | RoleRoute: ADMIN, MODERATOR |
| /moderation/stats | ModerationStatsPage | RoleRoute: ADMIN, MODERATOR |
| /moderation/my-actions | ModerationMyActionsPage | RoleRoute: ADMIN, MODERATOR |
| /my-reports | MyReportsPage | ProtectedRoute |
| /org/verification | OrgVerificationPage | RoleRoute: ORGANIZER, ADMIN |
| /org/stats | OrgStatsPage | RoleRoute: ORGANIZER |
| /hours | HoursCertificatesPage | RoleRoute: VOLUNTEER |
| /achievements | AchievementsPage | RoleRoute: VOLUNTEER |
| /recommendations | RecommendationsPage | RoleRoute: VOLUNTEER, ORGANIZER, ADMIN, MODERATOR |
| /settings | SettingsPage | ProtectedRoute |
| /me | ProfileMePage | ProtectedRoute |
| /create-event | CreateEventPage | RoleRoute: ORGANIZER |
| /org/opportunities/:id/edit | CreateEventPage | RoleRoute: ORGANIZER |
| /my-projects | MyProjectsPage | Публично (контент по авторизации) |
| /my-applications | MyApplicationsPage | RoleRoute: VOLUNTEER |
| /my-initiatives | MyInitiativesPage | RoleRoute: ORGANIZER |
| /messages | MessagesPage | RoleRoute: VOLUNTEER, ORGANIZER |
| /join/:token | JoinOrgPage | Публично (принятие инвайта) |
| /403 | ForbiddenPage | Публично |
| * | NotFoundPage | Публично |

---

## 22. Методы API-клиента (api/client.ts, contracts)

Список методов интерфейса ApiClient (вызываются из store):

- **Auth:** (через отдельные эндпоинты или мок) login, register, logout.
- **Opportunities:** listOpportunities, createOpportunity, updateOpportunity.
- **Applications:** applyToOpportunity (и с формой), cancelApplication, listApplications, updateApplicationStatus (через setApplicationStatus на бэкенде).
- **Recommendations:** listRecommendations.
- **Reviews:** createReview, getOpportunitySentiment.
- **Conversations:** listConversations.
- **Messages:** sendMessage (в контексте диалога).
- **Org:** createOrgInvite, revokeOrgInvite, acceptOrgInvite, updateOrgConversationMeta; fetchMyOrgMembers (REST или мок).
- **Users:** updateMe (PATCH /users/me).
- **Hours:** addHourEntry, setHourEntryStatus; generateCertificate.
- **Org verification:** submitOrgVerification, setOrgVerificationStatus.
- **Moderation:** setModerationStatus, assignModerationReport (если есть).
- **Admin:** setUserRole, setUserStatus, setOpportunityVisibility, updatePlatformSettings.
- **Audit:** listAuditEvents.
- **Analytics:** trackEvent, listProductEvents.
- **Badges:** getMyBadges, getUserBadges, markBadgesSeen, getNewBadgeCount.
- **Export:** (при FEATURE_ESG) экспорт заявок/часов.

Каждый метод в http-режиме маппится на REST или RPC (см. docs/ARCHITECTURE.md).

---

## 23. Глоссарий

| Термин | Значение |
|--------|----------|
| **Opportunity** | Возможность (мероприятие, удалённая или долгосрочная вакансия) для волонтёров. |
| **Application** | Заявка волонтёра на участие в возможности (отклик). |
| **Conversation** | Диалог между волонтёром и организатором по заявке. |
| **Review** | Отзыв волонтёра после участия (рейтинг 1–5, текст); обогащается ML (sentiment, эмоции, аспекты). |
| **Sentiment** | Тональность отзыва: positive / neutral / negative; score 0–1; используется для sentimentBoost в рекомендациях. |
| **Hybrid recommender** | Комбинация текстового сходства (BERT или TF-IDF), коллаборативной фильтрации (SVD) и правил (город, категория). |
| **CF** | Collaborative Filtering — рекомендации на основе поведения пользователей (матрица взаимодействий, SVD). |
| **RPC** | Legacy API: один endpoint POST /api/<methodName>, тело — JSON с параметрами метода. |
| **REST** | API с ресурсами и методами HTTP (GET /opportunities, POST /reviews и т.д.). |
| **Guard** | В NestJS — проверка доступа перед выполнением обработчика (JWT, роли). |
| **DTO** | Data Transfer Object — объект для валидации входящих данных (class-validator). |
| **Cursor pagination** | Пагинация по курсору (id или timestamp) вместо offset; устойчива при изменении данных. |
| **OptionalJwtGuard** | JWT опционален: если передан — user в request, иначе null (для публичных страниц с персональным контентом при входе). |
| **RoleRoute** | Компонент роутинга: доступ только при одной из указанных ролей. |
| **ProtectedRoute** | Компонент роутинга: доступ только при авторизации. |
| **ApiSnapshot** | В моках — снимок состояния store (users, opportunities, applications, …), передаётся в каждый вызов API. |
| **Zustand** | Библиотека глобального состояния без провайдеров; один store, методы и слайсы. |
| **Prisma** | ORM для Node.js: схема в schema.prisma, миграции, типизированный клиент. |
| **Pydantic** | Валидация и сериализация данных в Python (FastAPI). |

---

## 24. Дерево ключевых файлов (для навигации)

```
volunex/
├── api/
│   ├── client.ts          # Реализация API (mock + HTTP)
│   ├── contracts.ts       # Типы запросов/ответов
│   ├── errors.ts          # ApiError
│   └── mock.ts            # Мок-функции
├── backend/
│   ├── prisma/schema.prisma
│   └── src/
│       ├── main.ts
│       ├── config/env.validation.ts
│       ├── common/guards, decorators, filters, strategies
│       └── modules/
│           ├── app.module.ts
│           ├── rpc-api.controller.ts
│           ├── auth/
│           ├── users/
│           ├── opportunities/
│           ├── applications/
│           ├── conversations/
│           ├── messages/
│           ├── reviews/
│           ├── recommendations/
│           ├── ml/
│           ├── admin/
│           ├── moderation/
│           ├── health/
│           └── ...
├── components/
│   ├── ui/                # Layouts, Button, toast, ErrorBoundary, ...
│   ├── admin/             # AdminLayout, AdminPages, ...
│   ├── map/               # Карта, маркеры, поиск
│   ├── reviews/           # ReviewForm, SentimentBadge
│   ├── Landing.tsx
│   ├── Auth.tsx
│   ├── Dashboard.tsx
│   ├── Opportunities.tsx
│   ├── OpportunityDetails.tsx
│   ├── Apply.tsx
│   ├── Recommendations.tsx
│   ├── Messages.tsx
│   ├── Moderation.tsx
│   └── ...
├── ml-service/app/
│   ├── main.py            # Эндпоинты
│   ├── models.py          # Pydantic
│   ├── recommender.py     # TF-IDF / BERT рекомендации
│   ├── hybrid_recommender.py
│   ├── collaborative_filter.py
│   ├── matcher.py
│   ├── sentiment_analyzer.py
│   ├── bert_embedder.py
│   └── health.py
├── store.ts
├── types.ts
├── constants.ts
├── App.tsx
├── index.tsx
└── docs/
    ├── FULL-SYSTEM-DOCUMENTATION.md  # этот файл
    ├── ARCHITECTURE.md
    ├── backend-architecture.md
    ├── database-schema-full.md
    └── ...
```

---

## 25. REST-эндпоинты бэкенда (полная таблица)

Префикс контроллера указан в скобках. Все запросы с телом — JSON; ответы — JSON. JWT в заголовке `Authorization: Bearer <token>` где указано «JWT».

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
| GET | /health | health | — | { status, db?, redis? } | Публично |

**Примечание:** Точные имена полей DTO см. в соответствующих модулях (dto/*.ts). RPC-методы дублируют часть REST; соответствие RPC ↔ REST — в разделе 38.

---

## 26. Модели Prisma — поля (краткий справочник)

| Модель | Ключевые поля |
|--------|----------------|
| **User** | id, email, passwordHash, name, role, status, avatar, skills[], locale, impactHours, bio, city, phone, telegram, settings (Json), companyId?, termsAcceptedAt, refreshTokenHash, createdAt, updatedAt |
| **Organization** | id, name, type?, address?, contactEmail?, contactPhone?, createdAt, updatedAt |
| **OrgMember** | id, organizationId, userId, role (OWNER|MANAGER|...), addedAt, invitedByUserId? |
| **OrgInvite** | id, organizationId, email, role, token, status, createdByUserId, acceptedAt?, acceptedByUserId?, revokedAt? |
| **Opportunity** | id, title, organizerId, organizationId, organizationName?, location?, geoLat?, geoLng?, date, type, description, imageUrl?, category, spotsTotal, spotsFilled, tags[], isArchived?, isClosed?, isHidden?, hiddenReason?, isDraft?, createdAt, updatedAt |
| **Application** | id, opportunityId, volunteerId, status, appliedDate, method?, formPayload (Json)?, createdAt |
| **Conversation** | id, applicationId, volunteerId, organizerId, opportunityId, createdAt, updatedAt |
| **Message** | id, conversationId, senderId, text, isSystem, createdAt |
| **Attachment** | id, entityType, entityId, kind (image|file), name, mimeType, size, url, messageId? |
| **Review** | id, authorId, targetId, targetType, opportunityId, rating, text?, sentimentLabel?, sentimentScore?, emotions[], aspects (Json)?, analyzedAt?, createdAt, updatedAt |
| **OrgConversationAssignment** | id, organizationId, conversationId, assignedToUserId?, assignedByUserId, assignedAt, slaDueAt?, priority? |
| **OrgConversationMeta** | id, organizationId, conversationId, state, internalNote?, updatedAt, updatedByUserId |
| **OrgQuickReply** | id, organizationId, title, text, createdByUserId, createdAt |
| **OrgVerificationRequest** | id, orgUserId, organizationId?, orgName, website?, inn?, contactName, contactEmail, contactPhone?, status, submittedAt?, reviewerNote?, updatedAt |
| **ModerationReport** | id, targetType, targetId, reporterId, status, assignedToUserId?, note?, createdAt, updatedAt |
| **HourEntry** | id, volunteerId, opportunityId, date, hours, note?, status (PENDING|VERIFIED|REJECTED), reviewerNote?, createdAt, updatedAt |
| **Certificate** | id, userId, periodLabel, issuedAt, ... |
| **Notification** | id, userId, type, title, body?, link?, read, createdAt |
| **AuditEvent** | id, actorId, action, targetType, targetId, details (Json)?, createdAt |
| **ProductEvent** | id, name, actorId?, occurredAt, props (Json)? |
| **Badge** | id, name, description?, ... |
| **UserBadge** | id, userId, badgeId, earnedAt, ... |
| **PlatformSettings** | key, value (Json) |
| **RefreshToken** | id, userId, token, expiresAt, createdAt |
| **PasswordResetToken** | id, userId, token, expiresAt, createdAt |
| **Company** | id, name, slug, settings?, createdAt, updatedAt (ESG phase 2) |

Полная схема и индексы — в `backend/prisma/schema.prisma` и в разделе 40 (справочник в SQL-виде).

---

## 27. Компоненты фронта (назначение)

**Страницы (components/*.tsx):**

| Файл | Назначение |
|------|------------|
| Landing.tsx | Лендинг: герой, блоки о платформе, CTA (вход/регистрация/каталог). |
| Auth.tsx | Логин, регистрация, сброс пароля, смена пароля по токену; табы/формы. |
| Dashboard.tsx | Дашборд волонтёра или организатора (зависит от роли): краткая сводка, ссылки на разделы. |
| Opportunities.tsx | Каталог возможностей: фильтры (поиск, категория, тип), список карточек, пагинация. |
| OpportunityDetails.tsx | Карточка одной возможности: описание, организатор, отзывы, sentiment, форма отзыва (если можно), кнопка отклика. |
| Apply.tsx | Форма отклика (one-click или расширенная форма с полями). |
| CreateEvent.tsx | Создание/редактирование возможности (форма: заголовок, описание, категория, дата, место, тип, места, изображение и т.д.). |
| MyProjects.tsx | Обёртка/редирект; MyApplicationsPage — мои заявки (волонтёр); MyInitiativesPage — мои инициативы (организатор). |
| Messages.tsx | Список диалогов и выбранный диалог: сообщения, отправка, вложения; интеграция с WebSocket для real-time. |
| ManageApplicants.tsx | Управление заявками по одной возможности: список кандидатов, смена статуса (одобрить/отклонить), ML-матч (если есть). |
| OrgInbox.tsx | Inbox организатора: диалоги по заявкам, назначение, мета (состояние, заметка), быстрые ответы. |
| OrgTeam.tsx | Команда организации: участники, инвайты; JoinOrgPage — принятие инвайта по токену (/join/:token). |
| OrgVerification.tsx | Форма подачи заявки на верификацию организации (организатор). |
| OrgStatsPage.tsx | Статистика организации. |
| OrganizerFlowPage.tsx | Управление возможностями и заявками организатора (flow). |
| Recommendations.tsx | Страница рекомендаций для волонтёра: карточки с причинами и sentiment boost. |
| HoursCertificates.tsx | Учёт часов волонтёра и генерация сертификатов. |
| AchievementsPage.tsx | Достижения и бейджи пользователя. |
| VolunteerCompleted.tsx | Страница «завершённые» для волонтёра. |
| VolunteerLeaderboard.tsx | Лидерборд волонтёров. |
| Moderation.tsx | Список жалоб, смена статуса, назначение (модератор/админ). |
| ModerationStatsPage.tsx | Статистика модерации. |
| ModerationMyActionsPage.tsx | Мои действия модератора. |
| MyReportsPage.tsx | Мои жалобы (кто подал). |
| ReportModal.tsx | Модалка подачи жалобы (targetType, targetId, текст). |
| ProfilePublic.tsx | Публичный профиль пользователя по id. |
| ProfileMe.tsx | Свой профиль (редактирование). |
| Settings.tsx | Настройки аккаунта (локаль, уведомления и т.д.). |
| OnboardingWizard.tsx | Онбординг после регистрации (5 шагов). |
| MapPage.tsx | Карта возможностей с маркерами и фильтрами. |
| TermsPage.tsx, PrivacyPage.tsx | Тексты условий и политики. |
| Forbidden.tsx | Страница 403. |
| NotFound.tsx | Страница 404. |
| SuspendedPage.tsx | Страница для заблокированного аккаунта. |

**UI (components/ui/):**

| Файл | Назначение |
|------|------------|
| Layouts.tsx | Navbar, Footer, PageContainer; навигационные ссылки по ролям. |
| Button.tsx | Кнопка (варианты: primary, secondary, ghost и т.д.). |
| TextField.tsx, TextAreaField.tsx, SelectField.tsx, Input.tsx | Поля ввода. |
| EmptyState.tsx | Пустое состояние: иконка, заголовок, описание, кнопка. |
| LinkButton.tsx | Кнопка-ссылка. |
| Badge.tsx | Бейдж (тег, статус). |
| NotificationCenter.tsx | Блок уведомлений (колокольчик, список). |
| FormError.tsx | Вывод ошибки формы. |
| PillTabs.tsx | Табы (пилюли). |
| ToggleSwitch.tsx | Переключатель. |
| PageLoader.tsx | Индикатор загрузки страницы. |
| ErrorBoundary.tsx | Перехват ошибок рендера, fallback UI. |
| ToastViewport.tsx, toast.tsx | Тосты (успех/ошибка/инфо). |

**Карта (components/map/):**

| Файл | Назначение |
|------|------------|
| AddressSearch.tsx | Поиск адреса (геокодинг). |
| MapControls.tsx | Элементы управления картой. |
| OpportunityMarker.tsx | Маркер возможности на карте. |
| ClusterMarker.tsx | Кластер маркеров. |
| OpportunityPopup.tsx | Попап при клике на маркер. |
| UserLocationMarker.tsx | Маркер текущего местоположения. |
| RadiusFilter.tsx, RadiusCircleLayer.tsx | Фильтр по радиусу и отрисовка круга. |
| MapStats.tsx | Статистика по карте. |
| FakeLocationPicker.tsx | Выбор точки на карте (для создания возможности). |

**Отзывы (components/reviews/):**

| Файл | Назначение |
|------|------------|
| ReviewForm.tsx | Форма отзыва: звёзды 1–5, текст, отправка (createReview). |
| SentimentBadge.tsx | Бейдж тональности (positive/neutral/negative, score, количество отзывов). |

**Админка (components/admin/):**

| Файл | Назначение |
|------|------------|
| AdminLayout.tsx | Layout админки: сайдбар, пункты меню, Outlet. |
| AdminPages.tsx | Все подстраницы: users, moderation, org-verification, settings, audit, analytics, ab-test, export (таблицы, формы, вызовы API). |
| AdminOrgVerification.tsx | Верификация организаций (админ). |
| AbTestPage.tsx | A/B сравнение (аналитика). |
| VolunteerPicker.tsx | Выбор волонтёра (например для A/B теста). |

---

## 28. WebSocket (чат)

- **Модуль:** ChatModule (backend); шлюз — ChatGateway.
- **Библиотека:** Socket.IO (IoAdapter в main.ts).
- **Назначение:** доставка новых сообщений в реальном времени и индикация «печатает» без опроса REST.
- **Подключение:** клиент подключается с токеном (query или handshake); сервер проверяет JWT и связывает сокет с userId.
- **Комнаты:** по conversationId — участники диалога в одной комнате. При отправке сообщения через REST (POST /conversations/:id/messages) сервер эмитит событие в комнату conversationId; клиент (Messages.tsx) подписан на эту комнату и добавляет сообщение в список.
- **События:** например `message:new`, `typing:start`, `typing:stop` (если реализованы). Точные имена см. в ChatGateway и фронтовом сокет-клиенте.

---

## 29. Файлы и загрузки (S3, presigned URL)

- **Эндпоинты:** POST /files/presigned-url (получить URL для загрузки), POST /files/confirm (подтвердить загрузку и сохранить метаданные в Attachment).
- **Поток:** 1) Клиент запрашивает presigned-url, передаёт entityType (например "message"), entityId, filename, mimeType, size. 2) Backend генерирует presigned URL для S3 (или аналога), возвращает url и key. 3) Клиент загружает файл по url (PUT). 4) Клиент вызывает /files/confirm с key, entityType, entityId — backend создаёт запись Attachment и привязывает к сообщению (messageId) при необходимости.
- **Конфиг:** S3_* переменные (bucket, region, credentials) в backend; при отсутствии загрузка может быть заглушкой или отключена.

---

## 30. Бейджи и уведомления

**Badges:** GET /badges/my — бейджи текущего пользователя; GET /badges/user/:userId — бейджи другого пользователя (профиль); POST /badges/mark-seen — отметить как прочитанные; GET /badges/new-count — количество новых. Модели: Badge (шаблон достижения), UserBadge (связь пользователь–бейдж, дата получения). На фронте — AchievementsPage, счётчик в Navbar (newBadgeCount).

**Notifications:** GET /notifications — список с пагинацией; PATCH /:id/read — прочитать одно; PATCH /read-all — прочитать все. Модель Notification: userId, type (APPLICATION_STATUS_CHANGED, NEW_MESSAGE, ...), title, body?, link?, read. Создание уведомлений — в сервисах (например при смене статуса заявки). Доставка в real-time может идти через WebSocket (отдельный gateway или тот же Chat).

---

## 31. Bootstrap и тесты

**Bootstrap (BootstrapModule):** при старте бэкенда может выполняться seed (создание начальных данных, если БД пуста) или миграции. Проверьте modules/bootstrap для точной логики.

**Тесты backend:** Jest; конфиг в backend (jest, tsconfig.spec.json). Тесты лежат рядом с модулями (*.spec.ts) или в test/. Пример: auth.service.spec.ts — проверки AuthService (refresh при null hash, при SUSPENDED). Запуск: `cd backend && npm run test`.

**Тесты frontend:** Vitest; тесты в tests/ (например geo.test.ts). Запуск: `npm run test` или `npm run test:run`.

**E2E:** Playwright (playwright.config.ts); сценарии в e2e/ при наличии. Запуск: `npm run test:e2e`.

---

## 32. Деплой (кратко)

- **Backend:** нужны PORT, NODE_ENV, DATABASE_URL, JWT_*, CORS_ORIGIN; опционально REDIS_URL, ML_SERVICE_URL. Перед стартом: `npx prisma generate`, `npx prisma migrate deploy`. Старт: `node dist/main` или `npm run start:prod`.
- **Frontend:** сборка `npm run build`; раздача статики (Nginx, CDN). Переменные VITE_* задаются на этапе сборки.
- **ML-сервис:** uvicorn/gunicorn; переменные USE_BERT, ALLOWED_ORIGIN, PORT. При первом запросе с BERT — загрузка модели с Hugging Face (нужен интернет и SSL).
- **Docker:** см. Dockerfile в корне или в backend/, ml-service/; docker-compose при наличии — сервисы backend, web, ml-service, postgres, redis. Детали — в deploy/README.md, RUNBOOK-OBSERVABILITY.md, SECURITY-CHECKLIST.md.

---

## 33. Типичные проблемы и что проверить

| Проблема | Что проверить |
|----------|----------------|
| 401 на запросах | Токен в заголовке Authorization; срок жизни access token; при 401 вызывается onUnauthorized (logout). |
| Рекомендации пустые | currentUser есть; listRecommendations вызывается; ML_SERVICE_URL доступен; в ML при USE_BERT — модель загружается (или TF-IDF без ошибок). |
| Sentiment не обновляется | После создания отзыва analyzeSentiment вызывается асинхронно; при ошибке ML поля Review остаются null — проверить логи backend и доступность ML. |
| CORS ошибки | CORS_ORIGIN на backend совпадает с origin фронта; для ML — ALLOWED_ORIGIN. |
| Миграции не применяются | DATABASE_URL верный; нет конфликтующих изменений схемы; при уникальных полях — нет дубликатов в данных. |
| Mock vs HTTP | VITE_API_MODE: mock — данные из constants; http — запросы на VITE_API_BASE_URL. |

---

## 34. Как добавить новый функционал (чеклист)

**Новый REST-эндпоинт (backend):**
1. Добавить метод в сервис (modules/<module>/<module>.service.ts).
2. Добавить обработчик в контроллер (modules/<module>/<module>.controller.ts): декораторы @Get/@Post/..., @Body()/@Query()/@Param(), guards (JwtAuthGuard, @Roles()).
3. При необходимости — DTO (modules/<module>/dto/) и валидация.
4. Если нужно — обновить RPC (rpc-api.controller.ts) для совместимости со старым клиентом.

**Новая страница (frontend):**
1. Создать компонент в components/ (например NewPage.tsx).
2. В App.tsx: lazy-импорт, Route с path и element; при необходимости обернуть в ProtectedRoute или RoleRoute.
3. Добавить ссылку в Navbar/меню (Layouts.tsx или конфиг навигации).

**Новое поле в БД:**
1. Изменить backend/prisma/schema.prisma (добавить поле в модель).
2. Выполнить `npx prisma migrate dev --name add_<field>`.
3. Обновить типы на фронте (types.ts) и в контрактах (api/contracts.ts) при участии поля в API.
4. Обновить сервисы и DTO бэкенда, которые читают/записывают эту модель.

**Новый метод в API-клиенте:**
1. Типы запроса/ответа в api/contracts.ts.
2. Метод в интерфейсе ApiClient (api/client.ts).
3. Реализация в createMockClient и в createHttpClient (REST или RPC).
4. При моке — функция в api/mock.ts.
5. Вызов из store (store.ts): новый экшен или расширение существующего.

---

## 35. RPC-методы (POST /api/<methodName>) — полная таблица

Все методы требуют JWT в заголовке, кроме listOpportunities (OptionalJwt). Тело запроса — JSON. Большинство помечены @deprecated в пользу REST (соответствие REST — в разделе 38).

| RPC-метод | Body (ключи) | Ответ | Кто может вызывать |
|-----------|----------------|--------|---------------------|
| listOpportunities | q?, category?, type?, organizerId?, page?: { limit?, cursor? } | { items, nextCursor?, total? } | Любой (JWT опционален) |
| listRecommendations | limit? | { items } | Авторизованный |
| createOpportunity | title, organizationId, organizationName?, location?, date?, type?, description?, imageUrl?, category?, spotsTotal?, tags?, isDraft? | { opportunity } | ORGANIZER |
| updateOpportunity | id, patch: Record<string, unknown> | { opportunity } | Автор или ADMIN |
| updateMe | name?, email?, bio?, city?, phone?, telegram?, skills?, locale?, settings? | { user } | Авторизованный |
| createOrgInvite | organizationId, email, role | { invite, auditEvent } | Авторизованный |
| revokeOrgInvite | inviteId | { invite, auditEvent } | Авторизованный |
| acceptOrgInvite | token | { invite, member, user, auditEvent } | Авторизованный |
| applyToOpportunity | opportunityId, method, form? | { application, conversation } | Авторизованный |
| cancelApplication | applicationId | Результат отмены | Авторизованный |
| updateApplicationStatus | applicationId, status | Результат обновления | Организатор заявки |
| listApplications | volunteerId?, organizerId?, opportunityId?, status?, page?: { limit?, cursor? } | { items, nextCursor } | VOLUNTEER (только свои), ORGANIZER (свои инициативы), ADMIN |
| listConversations | volunteerId?, organizerId?, opportunityId?, page?: { limit?, cursor? } | { items, nextCursor } | Авторизованный |
| sendMessage | conversationId, senderId, text, attachments? | { message } | Участник диалога |
| updateOrgConversationMeta | organizationId, conversationId, patch: { state?, internalNote? } | Результат | Авторизованный (орг) |
| addHourEntry | opportunityId, date, hours, note? | Результат | VOLUNTEER |
| setHourEntryStatus | id, status, reviewerNote? | Результат | Организатор возможности |
| submitOrgVerification | orgName, website?, inn?, contactName, contactEmail, contactPhone?, organizationId? | Результат | ORGANIZER, ADMIN |
| setOrgVerificationStatus | id, status, reviewerNote? | Результат | ADMIN |
| setModerationStatus | id, status, note? | Результат | MODERATOR, ADMIN |
| generateCertificate | periodLabel, periodStart?, periodEnd? | Certificate | VOLUNTEER |
| listAuditEvents | actorId?, targetType?, targetId?, page?: { limit?, cursor? } | { items, nextCursor? } | ADMIN |
| trackEvent | name, occurredAt?, props? | 200 | Любой (в т.ч. без JWT) |
| setUserRole | userId, role | Результат | ADMIN |
| setUserStatus | userId, status | Результат | ADMIN |
| updatePlatformSettings | settings: { categories?, maxFilesPerUpload?, maxUploadSizeBytes?, allowedMimeTypes?, moderationSettings? } | Результат | ADMIN |
| setOpportunityVisibility | opportunityId, hidden, reason? | Результат | ADMIN |
| listProductEvents | name?, actorId?, page?: { limit?, cursor? } | { items, nextCursor? } | ADMIN |

**Вызов с фронта:** в режиме `VITE_API_MODE=http` клиент отправляет `POST ${VITE_API_BASE_URL}/api/${methodName}` с телом из контракта; заголовок `Authorization: Bearer <accessToken>`.

---

## 36. Конфиг карты и навигации по ролям

**Файл:** `config/mapStyle.ts`

- **MAP_STYLES** — URL стилей карты (Carto): voyager (по умолчанию), dark, light. API-ключ не нужен.
- **DEFAULT_MAP_STYLE** — `'voyager'`.
- **MAP_CONFIG** — defaultCenter (Москва 55.7558, 37.6173), defaultZoom 10, minZoom 3, maxZoom 18, clusterRadius 60, clusterMaxZoom 14. Используется в MapPage и компонентах карты для центрирования, кластеризации маркеров и ограничений зума.

**Файл:** `config/roleAccess.ts`

- **ROLE_HOME_PATH** — куда вести пользователя по роли после входа: GUEST → /, VOLUNTEER → /app, ORGANIZER → /org, MODERATOR → /moderation, ADMIN → /admin.
- **ROLE_MY_AREA_PATH** — пункт «моя зона» в навбаре: для волонтёра /my-applications, для организатора /my-initiatives и т.д.
- **ROLE_MY_AREA_LABEL_KEY** — i18n-ключ подписи этого пункта (nav.myApplications, nav.myInitiatives, …).
- **ROLE_FALLBACK_PATH** — куда редиректить при заходе не в свою зону (например организатора на /admin → /org).
- Функции **getHomePath(role)**, **getMyAreaPath(role)**, **getMyAreaLabelKey(role)**, **getFallbackPath(role)** — используются в Layouts (Navbar), в RoleRoute (fallbackTo), в MyProjectsRedirectPage.

---

## 37. Пошаговый деплой (сервер с Docker)

Ниже — обобщённая последовательность. Детали под ваш хостинг — в `deploy/README.md`, `deploy/RUNBOOK-OBSERVABILITY.md`, `deploy/SECURITY-CHECKLIST.md`.

**1. Подготовка сервера**

- Ubuntu (или другой Linux) с Docker и Docker Compose.
- Установка: `apt update && apt install -y docker.io docker-compose-plugin`, `systemctl enable docker --now`, `usermod -aG docker $USER`.

**2. Код на сервере**

- Клонировать репозиторий в каталог (например `/opt/volunex`) или залить проект по scp/rsync.

**3. Переменные окружения**

- В корне проекта (рядом с `docker-compose.yml`) создать `.env`. Обязательно: POSTGRES_PASSWORD, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET (длинные случайные строки), CORS_ORIGIN (origin фронта, например https://yourdomain.com), при необходимости FRONTEND_URL, DATABASE_URL (если БД снаружи). Для backend: PORT, NODE_ENV, ML_SERVICE_URL (если ML в отдельном контейнере — http://ml-service:8000). Не коммитить `.env` в Git.

**4. Запуск**

- `docker compose up -d --build`. Первый запуск соберёт образы; backend при старте может выполнить `prisma migrate deploy` (если настроено в entrypoint/command).

**5. Сид (опционально)**

- `docker compose exec backend npx prisma db seed` — создание тестового админа/данных, если в проекте есть seed.

**6. Обновление после изменений**

- На сервере: `git pull` (или залить новую версию), затем `docker compose up -d --build`. Пересоберутся образы (в т.ч. фронт), контейнеры перезапустятся.

**7. Проверки**

- Backend: `curl https://yourdomain.com/health` (или порт backend) — ответ с status.
- Frontend: открыть сайт в браузере; при `VITE_API_MODE=http` и `VITE_API_BASE_URL` на ваш backend запросы должны идти на бэкенд без CORS-ошибок.
- ML: при отдельном контейнере проверить ML_SERVICE_URL из backend (например `curl http://ml-service:8000/health` из сети контейнеров).

**Дополнительно:** Nginx (конфиг в `deploy/nginx.conf` при наличии), SSL (Let's Encrypt), мониторинг и логи — см. deploy/RUNBOOK-OBSERVABILITY.md, SECURITY-CHECKLIST.md.

---

## 38. Соответствие RPC и REST + ESG (консолидировано из ARCHITECTURE.md)

**REST** — основной способ взаимодействия фронта с бэкендом. **RPC** (`POST /api/<methodName>`) — legacy до завершения миграции; фронт в режиме `http` пока часть вызовов делает через RPC. Таблица соответствия:

| RPC-метод | REST-эквивалент | Примечание |
|-----------|------------------|------------|
| listOpportunities | GET /opportunities | Query: q, category, type, organizerId, limit, cursor |
| createOpportunity | POST /opportunities | Body: CreateOpportunityDto |
| updateOpportunity | PATCH /opportunities/:id | Body: UpdateOpportunityDto |
| updateMe | PATCH /users/me | Body: UpdateMeDto |
| listRecommendations | (нет REST) | Пока только RPC или отдельный сервис рекомендаций |
| createOrgInvite | POST /organizations/:id/invites | |
| revokeOrgInvite | POST /organizations/invites/:inviteId/revoke | |
| acceptOrgInvite | POST /organizations/invites/accept | Body: { token } |
| applyToOpportunity | POST /applications/opportunities/:opportunityId/apply | |
| cancelApplication | POST /applications/:id/cancel | |
| updateApplicationStatus | PATCH /applications/:id/status | |
| listApplications | GET /applications | Query: volunteerId, organizerId, opportunityId, status, limit, cursor |
| listConversations | GET /conversations | Query: volunteerId, organizerId, opportunityId, limit, cursor |
| sendMessage | POST /conversations/:id/messages | Body: { text, attachments? } |
| updateOrgConversationMeta | PATCH /organizations/:orgId/conversations/:conversationId/meta | |
| addHourEntry | POST /hours | Body: AddHourEntryDto |
| setHourEntryStatus | PATCH /hours/:id/status | |
| submitOrgVerification | POST /org-verification | |
| setOrgVerificationStatus | PATCH /org-verification/:id/status | |
| setModerationStatus | PATCH /moderation/reports/:id | |
| generateCertificate | POST /hours/generate | Body: { periodLabel } |
| listAuditEvents | GET /admin/audit | Query: actorId, targetType, targetId, limit, cursor |
| trackEvent | POST /analytics/track | |
| setUserRole | PATCH /admin/users/:id/role | |
| setUserStatus | PATCH /admin/users/:id/status | |
| updatePlatformSettings | PATCH /admin/settings | |
| setOpportunityVisibility | PATCH /admin/opportunities/:id/visibility | |
| listProductEvents | GET /admin/analytics/events | |

**ESG / Company (phase 2):** Модели `Company` и поле `User.companyId` в схеме зарезервированы под ESG-отчёты (привязка волонтёров к компаниям, экспорт по компании). В сиде и текущем UI компания не используется. Эндпоинты экспорта (`GET /admin/export/applications`, `GET /admin/export/hours`) включены только при `FEATURE_ESG=true` в `.env`; иначе возвращается 404.

---

## 39. Архитектура подсистем бэкенда (консолидировано из backend-architecture.md)

### 39.1 Auth

- **Регистрация:** POST /auth/register → bcrypt hash пароля, создание User (role VOLUNTEER/ORGANIZER), при желании email verification (токен в Redis или БД с TTL).
- **Вход:** POST /auth/login (email + password) → проверка пароля и User.status (ACTIVE/SUSPENDED/DELETED); при SUSPENDED/DELETED — 403.
- **Токены:** Access — JWT, short-lived (15–60 min), в payload: userId, role. Refresh — случайный токен в таблице `refresh_tokens` (userId, token, expiresAt). При logout — инвалидация refresh; при refresh — выдача новой пары и rotate.
- **Запросы:** заголовок `Authorization: Bearer <access_token>`. Guard извлекает JWT, верифицирует, кладёт user в request. OptionalJwtGuard — для публичных эндпоинтов (например listOpportunities).
- **Сброс пароля:** forgot-password → токен (Redis/таблица), письмо; reset-password (token, newPassword) → обновление passwordHash, инвалидация токена.

### 39.2 Уведомления

- **Создание:** сервисы вызывают NotificationsService.create({ userId, type, title, body?, link? }). Запись в БД (notifications).
- **Real-time:** при создании — эмит в WebSocket (канал user:{userId}). NotificationsGateway подписывает сокет на канал; при нескольких инстансах — Redis Pub/Sub.
- **Список и прочтение:** GET /notifications (cursor), PATCH /:id/read, PATCH /read-all. Email/push — опционально через очередь (BullMQ).

### 39.3 Чат (WebSocket)

- Один Conversation на одну Application; участники — volunteer и organizer.
- **Подключение:** аутентификация по JWT (query или handshake), привязка socket к userId.
- **Комнаты:** комната = conversation:{conversationId}. Участники при открытии чата делают join. Отправка сообщения: REST POST /conversations/:id/messages → сохранение Message, эмит в комнату события message:new. Typing: клиент шлёт typing по WS, сервер ретранслирует в комнату. Read receipts: PATCH /conversations/:id/read обновляет conversation_reads.
- **Масштабирование:** Redis Adapter для Socket.IO — публикация в Redis канал, каждый инстанс шлёт в свои сокеты в комнате.

### 39.4 Загрузка файлов (S3, presigned URL)

- Клиент запрашивает presigned URL (POST /files/presigned-url: entityType, entityId, kind, name, mimeType, size). Backend проверяет лимиты (platform_settings), генерирует key и presigned PutObject URL. Клиент загружает файл напрямую в S3. Затем POST /files/confirm (key, entityType, entityId, …) → запись Attachment, привязка к message при необходимости. URL для чтения — публичный путь S3 или CDN.
- **Безопасность:** валидация MIME и размера на бекенде; bucket policy — запрет публичного списка; CORS только с домена фронта.

### 39.5 Масштабирование (до ~1M пользователей)

| Компонент | Стратегия |
|-----------|-----------|
| **NestJS** | Stateless, несколько инстансов за load balancer. Контекст только в JWT и Redis. |
| **PostgreSQL** | Primary + read replicas. Чтение (list opportunities, conversations, notifications) — с реплик; запись — в primary. Connection pooling (PgBouncer или Prisma pool). Партиционирование тяжёлых таблиц (audit_events, product_events, notifications) при росте. |
| **Redis** | Refresh tokens (опционально), rate limit, кеш, Pub/Sub для WS и уведомлений. При росте — Redis Cluster. |
| **WebSocket** | Redis Adapter: все инстансы подписаны на одни каналы. Sticky session уменьшает пересылки. |
| **S3** | Один bucket, префиксы по типу/дате. CDN перед S3 для отдачи файлов. |
| **Очереди** | BullMQ (email, push, тяжёлые задачи) — воркеры в отдельных процессах/контейнерах. |

---

## 40. Схема БД — справочник в SQL-виде (консолидировано из database-schema-full.md)

Ниже — описание таблиц и enum в виде, удобном для консультаций. Актуальный источник истины — `backend/prisma/schema.prisma` и миграции.

### 40.1 ENUM-ы

- **user_role:** GUEST, VOLUNTEER, ORGANIZER, ADMIN, MODERATOR  
- **user_status:** ACTIVE, SUSPENDED, DELETED  
- **org_member_role:** OWNER, MANAGER, RECRUITER, CONTENT, VIEWER  
- **org_invite_status:** PENDING, ACCEPTED, REVOKED, EXPIRED  
- **org_conversation_priority:** LOW, NORMAL, HIGH  
- **org_conversation_state:** OPEN, WAITING_VOLUNTEER, NEEDS_REVIEW, DONE  
- **opportunity_type:** Event, Remote, Long-term  
- **application_status:** PENDING, APPROVED, REJECTED, COMPLETED  
- **application_method:** ONE_CLICK, FORM  
- **review_target_type:** USER, ORGANIZATION  
- **org_verification_status:** NOT_SUBMITTED, IN_REVIEW, APPROVED, REJECTED  
- **moderation_target_type:** USER, OPPORTUNITY, MESSAGE  
- **moderation_report_status:** OPEN, IN_REVIEW, RESOLVED, REJECTED  
- **hour_entry_status:** PENDING, VERIFIED, REJECTED  
- **notification_type:** APPLICATION_STATUS_CHANGED, NEW_MESSAGE, OPPORTUNITY_UPDATE, NEW_MODERATION_REPORT, SYSTEM  
- **attachment_kind:** image, file  

### 40.2 Таблицы (краткий список)

users, refresh_tokens, organizations, org_members, org_invites, opportunities, applications, conversations, conversation_reads, messages, attachments, org_conversation_assignments, org_conversation_meta, org_quick_replies, reviews, org_verification_requests, moderation_reports, moderation_report_history, hour_entries, certificates, notifications, audit_events, product_events, platform_settings, badges, user_badges, password_reset_tokens, company (ESG phase 2).

### 40.3 Ключевые таблицы (поля)

**users:** id (PK), email (UNIQUE), password_hash, name, role, status, avatar, skills[], locale, impact_hours, bio, city, phone, telegram, settings (JSONB), company_id? (ESG), terms_accepted_at, refresh_token_hash?, created_at, updated_at. Индексы: email, (role, status).

**opportunities:** id, title, organizer_id, organization_id, organization_name?, location?, geo_lat?, geo_lng?, date, type, description, image_url?, category, spots_total, spots_filled, tags[], is_archived?, is_closed?, is_hidden?, hidden_reason?, is_draft?, created_at, updated_at. Индексы: organizer_id, organization_id, (category, date), (is_hidden, is_closed, is_archived).

**reviews:** id, author_id, target_id, target_type, opportunity_id, rating, text?, **sentiment_label?**, **sentiment_score?**, **emotions[]**, **aspects (JSONB)?**, **analyzed_at?**, created_at, updated_at. Индексы: (target_id, target_type), opportunity_id, author_id. Поля sentiment_* и emotions, aspects, analyzed_at заполняются ML-сервисом (анализ тональности).

**applications:** id, opportunity_id, volunteer_id, status, applied_date, method?, form_payload (JSONB)?, created_at. Уникальность: (opportunity_id, volunteer_id).

**conversations:** id, application_id (UNIQUE), volunteer_id, organizer_id, opportunity_id, created_at, updated_at. Один чат на одну заявку.

**messages:** id, conversation_id, sender_id, text, is_system, created_at.

**attachments:** id, entity_type, entity_id, kind, name, mime_type, size, url, message_id? (FK при привязке к сообщению). Индекс: (entity_type, entity_id).

**hour_entries:** id, volunteer_id, opportunity_id, opportunity_title?, organizer_id, date, hours, note?, status, reviewer_note?, created_at, updated_at.

**notifications:** id, user_id, type, title, body?, link?, read, created_at. Индексы: user_id, (user_id, read, created_at).

**audit_events:** id, actor_id, actor_role, action, target_type, target_id, details (JSONB)?, created_at.

**platform_settings:** id (или ключ), categories[], max_files_per_upload, max_upload_size_bytes, allowed_mime_types[], moderation_settings (JSONB)?, updated_at.

Остальные таблицы (org_members, org_invites, org_conversation_assignments, org_conversation_meta, org_quick_replies, org_verification_requests, moderation_reports, moderation_report_history, certificates, product_events, refresh_tokens, badges, user_badges и т.д.) — см. раздел 26 и `backend/prisma/schema.prisma`.

### 40.4 Порядок создания (зависимости)

ENUM-ы → users → organizations → org_members, org_invites → opportunities → applications → conversations, conversation_reads, messages → attachments → org_conversation_assignments, org_conversation_meta, org_quick_replies → reviews → org_verification_requests → moderation_reports, moderation_report_history → hour_entries, certificates → notifications → audit_events, product_events → platform_settings. (refresh_tokens, password_reset_tokens, badges, user_badges, company — по мере появления в схеме.)

---

## 41. Стек бэкенда и установка (консолидировано из backend-stack.md)

**Выбор стека (рекомендуемый):** Node.js 20 LTS, TypeScript 5.x, NestJS (в проекте; в доке упоминался Express как альтернатива), PostgreSQL 16+, Prisma 5.x, JWT, class-validator/class-transformer, dotenv. Один язык с фронтом, типы из api/contracts переиспользуются.

**Совместимость с ML:** Обучение и тяжёлые модели — на Python (scikit-learn, PyTorch). Node-бэкенд — оркестратор: CRUD, auth, API; для матчинга/рекомендаций вызывает ML-сервис по HTTP. Варианты: отдельный ML-сервис (Python), общий PostgreSQL для фичей, при росте — очередь задач (Redis/RabbitMQ). В Prisma хранить всё для фичей (предпочтения, навыки, город, история заявок). Эндпоинт рекомендаций на бэкенде: внутри вызывает Python и отдаёт ответ; контракт (score + reason) не меняется.

**Что установить:** Node.js 20+ (или 22 LTS), PostgreSQL 16/17 (локально или Docker: `docker run -d --name volunex-pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=volunex -p 5432:5432 postgres:16-alpine`), Git. В проекте бэкенд уже в `backend/` (NestJS, не Express); полная пошаговая установка «с нуля» — в исходном backend-stack.md.

**Чеклист (ориентир):** Node 20+, Postgres 16, папка backend с зависимостями, Prisma schema и миграции, .env (DATABASE_URL, JWT_*), `npm run dev` в backend, на фронте VITE_API_MODE=http и VITE_API_BASE_URL на бэкенд.

---

## 42. Сущности: соответствие типов и кода (консолидировано из entities-mapping.md)

| Сущность | В коде | Расхождение |
|----------|--------|-------------|
| Пользователи | User, UserRole, UserStatus, settings (matching) | — |
| Организации | Organization (модель есть в Prisma), OrgMember, OrgInvite, inbox, SLA, quick replies | — |
| Миссии | Opportunity | В коде имя Opportunity, не «Mission». Длительность — не отдельное поле. |
| Отклики | Application | — |
| Часы и сертификаты | HourEntry, Certificate | В Certificate опционально signedAt, verifiedByUserId. |
| Чат | Conversation, Message | Один чат на одну заявку (applicationId). |
| Отзывы | Review (с sentiment) | — |
| Рекомендации / ML | settings.matching, MlService, hybrid-recommend, sentiment | Векторы в ML-сервисе; pgvector при необходимости. |

**Рекомендации из маппинга:** (1) Organization уже в схеме. (2) Термин: «возможность» / Opportunity в продукте и доке. (3) Certificate: при необходимости signedAt, verifiedByUserId. (4) Embeddings: при этапе ML — таблицы/поля под векторы, pgvector.

---

## 43. Дорожная карта (консолидировано из ROADMAP.md)

**Цель:** открытый тестовый проект для друзей; дальше — реальная почта, домен, прод.

**Оценка готовности (условная):** Бэкенд ~98%, фронт и интеграция ~95%, безопасность ~88%, качество (тесты, док) ~55%, production ~55%. Общий прогресс ~80%.

**Что сделать дальше:** (1) Email для восстановления пароля — сделано (Nodemailer по env); в проде задать SMTP. (2) Окружение: домен, SSL, CORS_ORIGIN (не * в проде), FRONTEND_URL, секреты в env. (3) Деплой: VPS/Railway/Render; минимум — backend + БД + статика; опционально Docker/docker-compose; health для оркестратора. (4) Тестовые пользователи: seed admin@volunex.local / admin123; открытая регистрация уже есть. (5) По желанию: e2e (backend test:e2e), throttler на Redis, инвалидация refresh в Redis при блокировке, npm audit, Swagger.

**Чеклист «открыть для друзей»:** Настроить SMTP в проде → задеплоить backend + БД + фронт → домен, SSL, CORS_ORIGIN, FRONTEND_URL → раздать ссылку и тестовые логины или регистрацию.

---

## 44. ML Integration Audit — сводка (консолидировано из ML-INTEGRATION-AUDIT.md)

Аудит интеграции ML: 25 проверок (Pydantic-модели, TF-IDF и matcher, эндпоинты FastAPI, русские reasons, Dockerfile, requirements, edge cases, docker-compose, ML_SERVICE_URL, MlModule/MlService, вызовы из RecommendationsService и ApplicationsService, типы и контракты на фронте, бейджи на страницах рекомендаций и кандидатов, mock, graceful degradation, отсутствие регрессий). **Результат: 25/25.** Вердикт: ML-интеграция готова к демо. При добавлении sentiment и hybrid-recommend проверки расширяются аналогично (модели, эндпоинты, вызовы с бэкенда, отображение на фронте).

---

## 45. Карта инициатив — аудит реализации (консолидировано из MAP-AUDIT.md)

**Стек:** react-map-gl (maplibre), supercluster, Carto basemaps (voyager, dark, light), framer-motion, Lucide React.

**Файлы:** MapPage.tsx, map/OpportunityMarker, ClusterMarker, OpportunityPopup, MapControls, config/mapStyle.ts, config/markerConfig.ts, utils/geo.ts (haversineKm).

**Функциональность:** Данные — listOpportunities (категория, тип, лимит 200). Фильтры: категория, тип. Только инициативы с geo.lat/lng. Стили: voyager (по умолчанию), dark, light. Центр по умолчанию — Москва, zoom 10. Кластеризация Supercluster; клик по кластеру — zoom. Маркеры: одна инициатива — SVG-пин по категории; кластер — круг с числом; «Вы здесь» после «Моё местоположение». Сайдбар: фильтры, счётчик, список с расстоянием от центра (haversine), клик по строке — flyTo + попап после moveend. Контролы: zoom, «Моё местоположение», «Показать все», смена стиля. Легенда категорий. Попап: категория, название, описание, мета, кнопка «Подробнее» → /opportunities/:id. Локализация: ключи map.* в ru/en. Доступность: aria-label, role, tabIndex где нужно.

---

## 46. Доступность (A11Y) — аудит (консолидировано из A11Y-AUDIT.md)

**Страницы при аудите:** /, /opportunities, /org, /admin.

**Известные моменты:** (1) Кнопки только с иконкой — должны иметь aria-label или скрытый текст. (2) Изображения — у значимых alt; декоративные alt="" или role="presentation". (3) Формы — поля связаны с видимыми label или aria-label/aria-labelledby. (4) Фокус — порядок табуляции и видимый focus на интерактиве. (5) Контраст — текст и кнопки WCAG AA (4.5:1 обычный, 3:1 крупный). Запуск: `npx @axe-core/cli http://localhost:5173/` и по другим маршрутам; после изменений UI — перезапуск и обновление отчёта.

---

## 47. Позиционирование и ICP (консолидировано из positioning-and-icp.md)

**Рекомендуемое позиционирование:** A — «ESG & Corporate Volunteering Platform» (основное); B — «Operating System for NPOs» (supply и продукт для организаций). Остальные (Impact Passport, skills-based matching, University) — следующие шаги.

**Primary ICP (платящий):** Руководитель HR/Sustainability/ESG, компания 500–10k сотрудников, одна страна → EU; боль — цели по корп. волонтёрству и отчётность; бюджет $5k–30k/год; триггер — ESG/инвесторы.

**Secondary ICP (supply):** НКО или корп. фонд, 5–10 возможностей в год, 1–2 в команде; боль — хаос в заявках и чатах; ценность «Добро» — inbox, SLA, роли, верификация, часы и сертификаты.

**Beachhead:** Одна страна EU (например Польша или UK), один язык, один тип платящего клиента и supply. Не смешивать в первый год несколько стран в один запуск.

**Killer feature:** Verified Impact Passport для волонтёра + Org Inbox с SLA в одном продукте. Уже есть: часы, сертификаты, org inbox, назначения, SLA, роли, верификация. В приоритете: страница Impact Passport, дашборд и экспорт для ESG; опционально подпись/верификация сертификата.

---

## 48. Контрибуция (консолидировано из CONTRIBUTING.md)

**Разработка:** (1) Клонировать репо, `npm ci`, в backend `npm ci`. (2) Скопировать backend `.env.example` в `.env`, задать DATABASE_URL, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET. (3) `cd backend && npx prisma migrate deploy && npx prisma db seed && cd ..`. (4) Backend: `cd backend && npm run dev`. (5) Фронт: `npm run dev` (опционально .env.local с VITE_API_MODE=http, VITE_API_BASE_URL=http://localhost:3001).

**Перед PR:** Линт и тесты: в корне `npm run lint`, `npm run test:run`, `npm run check:mock`; в backend `npm run lint`, `npm run test`. CI должен проходить.

**CI (GitHub Actions):** frontend — lint, test:run, check:mock; backend — lint, test; затем e2e (Postgres, Redis, миграции, сборка, Playwright). Рекомендуется branch protection для main: PR обязателен, статусы frontend и backend (и при желании e2e) должны быть зелёными.

**Стиль кода:** SOLID, KISS; следовать паттернам проекта (см. разделы 2, 5, 38 данного документа).

---

## 49. Карта страниц (sitemap) — консолидировано из sitemap.md

**Всего уникальных страниц: 42.** Гость: /, /opportunities, /opportunities/:id, /map, /profile/:id, /login, /signup, /forgot-password, /reset-password, /join/:token. Волонтёр: /app, /app/completed, /app/leaderboard, /opportunities/:id/apply, /my-applications, /hours. Организатор: /org, /org/flow, /org/opportunities/:id/applicants, /org/opportunities/:id/edit, /org/team, /org/inbox, /org/verification, /create-event, /my-initiatives. Модератор: /moderation, /moderation/stats, /moderation/my-actions. Админ: /admin, /admin/users, /admin/moderation, /admin/moderation-settings, /admin/org-verification, /admin/settings, /admin/audit, /admin/analytics. Общие: /onboarding, /my-reports, /messages, /recommendations, /settings, /me, /my-projects (редирект). Полная Mermaid-диаграмма маршрутов — в исходном sitemap.md.

---

## 50. Аудит страниц и ролей (консолидировано из audit-pages-roles.md)

**Итог:** Роли (GUEST–ADMIN) используются последовательно. Маршруты защищены ProtectedRoute/RoleRoute. getHomePath по роли: организатор → /org, админ → /admin, модератор → /moderation, остальные → /app. MyProjectsRedirectPage: организатор → /my-initiatives, волонтёр → /my-applications, админ → /admin, модератор → /moderation. Fallback при заходе не в свою зону — по роли (раздел 36). SUSPENDED/DELETED → редирект на /suspended. Конфиг доступа — config/roleAccess.ts (раздел 36). Сводка по ролям: Гость — главная, каталог, карта, профиль, логин, сброс, /join; Волонтёр — /app, заявки, часы, сообщения, рекомендации, настройки; Организатор — /org, заявки, команда, inbox, верификация, создание инициатив; Модератор — /moderation, статистика, мои действия; Админ — /admin, пользователи, модерация, настройки, верификация орг, аудит, аналитика.

---

Конец документа. Вся информация из ARCHITECTURE.md, backend-architecture.md, database-schema-full.md, backend-stack.md, entities-mapping.md, ROADMAP.md, ML-INTEGRATION-AUDIT.md, MAP-AUDIT.md, A11Y-AUDIT.md, positioning-and-icp.md, CONTRIBUTING.md, sitemap.md и audit-pages-roles.md включена в этот файл (разделы 38–50). Для точечных деталей по конкретному модулю или файлу используйте поиск по репозиторию.
