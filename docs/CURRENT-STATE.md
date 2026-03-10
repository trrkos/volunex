# Volunex — актуальное состояние проекта (текущая версия)

Документ описывает стек, архитектуру, реализованный функционал и оставшиеся планы на момент актуальной версии.

---

## 1. Стек технологий

### Фронтенд (корень репозитория)

| Категория | Технологии |
|-----------|------------|
| Сборка | Vite 6, TypeScript 5.8 |
| UI | React 19, React DOM 19 |
| Стили | Tailwind CSS v4 (@tailwindcss/vite, PostCSS, Autoprefixer) |
| Роутинг | React Router 7 (HashRouter) |
| Состояние | Zustand 5 |
| i18n | i18next 25, react-i18next 16, i18next-browser-languagedetector (RU/EN) |
| Анимации | Framer Motion 12 |
| Графики | Recharts 3 |
| Иконки | Lucide React |
| Карта | Leaflet 1.9, react-leaflet 5 |
| Тесты | Vitest 4, @testing-library/react, jsdom; Playwright (@playwright/test) для e2e |

### Бэкенд (папка `backend/`)

| Категория | Технологии |
|-----------|------------|
| Фреймворк | NestJS 11 |
| БД | PostgreSQL 16, Prisma 6 |
| Аутентификация | Passport, passport-jwt, @nestjs/jwt, bcrypt |
| Валидация | class-validator, class-transformer |
| Безопасность | Helmet, @nestjs/throttler |
| Реальное время | Socket.io, @nestjs/websockets, @nestjs/platform-socket.io |
| Файлы | AWS SDK (S3-совместимое хранилище), presigned URL |
| Почта | Nodemailer |
| Очереди/события | ioredis (Redis) — EventBus на Redis Streams или in-memory |
| Наблюдаемость | Кастомный LoggerService (JSON, requestId), MetricsService (/metrics, /metrics/prometheus), runbook в deploy/ |
| Запуск/сборка | ts-node-dev (dev), tsc (build), Node (start), Prisma (migrate, seed) |
| Тесты | Jest 30, supertest (e2e) |

### Инфраструктура и деплой

| Категория | Технологии / место |
|-----------|---------------------|
| Контейнеры | Docker Compose: postgres, redis, backend, web (nginx + статика фронта) |
| Прокси | Nginx (HTTPS, редирект 80→443, CSP, заголовки безопасности) |
| Документация | docs/ (архитектура, роадмап, аудит), deploy/ (runbook, security, nginx) |

---

## 2. Архитектура

### Общая схема

- **Один репозиторий:** фронт в корне, бэкенд в `backend/`, конфиги деплоя в `deploy/`.
- **Фронт:** SPA на React, единая точка входа через `api/client.ts`: режим `mock` (данные из constants + store) или `http` (RPC + REST к бэкенду). Переключение: `VITE_API_MODE`, `VITE_API_BASE_URL` в `.env.local`.
- **Бэкенд:** монолит NestJS. Единая точка входа для фронта — RPC (`POST /api/*`) в `rpc-api.controller.ts` плюс REST для auth, organizations, health, metrics, export и т.д.
- **БД:** одна PostgreSQL, схема в `backend/prisma/schema.prisma`. Миграции в `backend/prisma/migrations/`.
- **События:** EventBus (Redis Streams при `REDIS_URL`, иначе in-memory). Топики: уведомления, сообщения чата, аудит. Подписчики: NotificationsGateway, ChatGateway, AuditService.

### Роли и доступ

| Роль | Доступ |
|------|--------|
| GUEST | Лендинг, каталог, детали инициатив, карта, логин/регистрация, terms/privacy |
| VOLUNTEER | Отклики, мои заявки, сообщения, чат, часы и сертификаты, рекомендации, профиль, настройки |
| ORGANIZER | Дашборд, создание/редактирование инициатив (в т.ч. черновики), управление заявками, верификация орг., команда и инвайты, inbox, flow |
| MODERATOR | Модерация (очередь, отчёты, статистика) |
| ADMIN | Всё выше + админка: пользователи, настройки, модерация, верификация орг., аудит, аналитика, экспорт CSV |

Защита: на фронте `ProtectedRoute`, `RoleRoute` (при отсутствии прав редирект на `/403`); на бэке `JwtAuthGuard`, `RolesGuard`.

### Основные маршруты фронта

- Публичные: `/`, `/opportunities`, `/opportunities/:id`, `/opportunities/:id/apply`, `/map`, `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/terms`, `/privacy`, `/profile/:id`.
- Волонтёр: `/app`, `/my-applications`, `/hours`, `/recommendations`, `/messages`, `/me`, `/settings`.
- Организатор: `/org`, `/org/flow`, `/org/team`, `/org/inbox`, `/org/verification`, `/create-event`, `/org/opportunities/:id/edit`, `/org/opportunities/:id/applicants`, `/my-initiatives`.
- Модерация: `/moderation`, `/moderation/stats`, `/moderation/my-actions`, `/my-reports`.
- Админ: `/admin/*` (users, moderation, org-verification, settings, audit, analytics, export).
- Служебные: `/403` (доступ запрещён), `*` (404), `/suspended`, `/join/:token`, `/onboarding`.

### Бэкенд: модули

Auth, Users, Organizations, Opportunities, Applications, Conversations, Messages, Notifications, Chat (WebSocket), Files (S3 presigned), Hours, Certificates, OrgVerification, Moderation, Audit, Admin, Analytics, Export, Health, Bootstrap, Mail, Prisma, EventBus (common), Observability (logger, metrics, request-context). RPC-методы в одном контроллере по контрактам из фронта.

### База данных (ключевые сущности)

User, Organization, OrgMember, OrgInvite, Opportunity (в т.ч. isDraft), Application, Conversation, Message, Attachment, Notification, File, HourEntry, Certificate, OrgVerificationRequest, ModerationReport, AuditEvent, PlatformSettings, Review, Company (для ESG), PasswordResetToken и др.

---

## 3. Реализованный функционал (кратко)

- **Auth:** регистрация, логин, refresh, logout, сброс пароля (токен в БД, Nodemailer по env), whitelist по email.
- **Инициативы:** CRUD, черновики (isDraft), фильтры, каталог без черновиков, скрытие черновиков от посторонних в findById.
- **Заявки и чат:** отклики (1-click и форма), смена статуса, диалоги, сообщения и вложения, WebSocket, уведомления.
- **Организации:** CRUD, инвайты по email, принятие/отзыв, роли (Owner, Manager, Recruiter, Content, Viewer), `GET /organizations/my/members` для дашборда.
- **Верификация организаций:** подача заявки, статусы, блок на дашборде организатора + CTA.
- **Модерация:** жалобы, статусы, назначение, смена статуса.
- **Часы и сертификаты:** внесение часов, верификация, генерация сертификатов за период.
- **Рекомендации v1:** rule-based (категории заявок, город), RPC `listRecommendations`, страница «Рекомендации» с reason.
- **Карта:** Leaflet, тайлы OSM, маркеры по geo, фильтры, список, переход в карточку.
- **Юридическое:** страницы `/terms`, `/privacy`, согласие при регистрации (termsAcceptedAt).
- **Экспорт (ESG v1):** модель Company, User.companyId, эндпоинты экспорта заявок и часов (CSV), админ-страница «Экспорт».
- **Наблюдаемость:** структурированные логи с requestId, метрики (JSON и Prometheus), runbook.
- **E2E:** Playwright, сценарии (гость→каталог→карточка; волонтёр→логин→отклик→мои заявки; организатор→логин→org), runbook в deploy/.

---

## 4. Что ещё не реализовано (планы)

### По ORG_ORGANIZER_TODO.md

- **Уведомления организатора:** проверить создание уведомления при новом отклике и отображение в NotificationCenter со ссылкой в поток/заявки.
- **Архив инициатив:** проверить ограничение доступа или пометку «В архиве» при переходе на архивную инициативу из каталога/детали.
- **Единая точка входа «Заявки»:** при росте — бейдж «N новых» в навбаре.
- **Аналитика для организатора:** отчёт по мероприятиям (заявки по статусам, заполняемость), экспорт в CSV, страница «Статистика».

### По PROJECT_STATUS_AND_PLAN.md (бэклог)

- **Frontend:** единые ошибки/валидация по всем формам; 404/403 и пустые состояния — 403 и пустые состояния сделаны; accessibility (клавиатура/aria/контраст).
- **Backend (уже в основном есть):** пункты из чеклиста закрыты; при желании — Swagger.
- **AI matching:** расширение сигналов, ML-ранкер, A/B, explainability UI.

### По ROADMAP / деплой

- Домен и SSL, CORS_ORIGIN и FRONTEND_URL для прода, выкладка на хостинг, тестовые пользователи/онбординг.
- По желанию: Throttler на Redis при нескольких инстансах, инвалидация refresh в Redis при блокировке, Swagger.

### Рейтинг доверия и аналитика

- Рейтинг на дашборде организатора пока «—»; при появлении отзывов можно считать средний.
- Просмотры и конверсия на карточках инициатив — плейсхолдер «—» до появления аналитики событий.

---

## 5. Как запускать

### Локально (разработка)

1. **Бэкенд** (нужны PostgreSQL и при желании Redis):
   ```bash
   cd backend
   cp .env.example .env   # задать DATABASE_URL, JWT_* и при необходимости REDIS_URL
   npx prisma migrate deploy
   npx prisma db seed
   npm run dev
   ```
   По умолчанию бэкенд на порту 3001.

2. **Фронт** (режим mock — без бэкенда; режим http — с бэкендом):
   ```bash
   npm install
   npm run dev
   ```
   По умолчанию фронт на порту 5173. Для работы с API создать `.env.local`:
   - `VITE_API_MODE=http`
   - `VITE_API_BASE_URL=http://localhost:3001`

3. **Через Docker Compose** (полный стек):
   ```bash
   # В корне, с настроенным .env (POSTGRES_PASSWORD, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET и т.д.)
   docker compose up -d --build
   ```

### Тесты

- Фронт: `npm run test` / `npm run test:run` (Vitest).
- E2E: `npm run test:e2e` (Playwright). Бэкенд и фронт должны быть подняты; см. `deploy/RUNBOOK-E2E.md`.
- Бэкенд: `cd backend && npm run test` / `npm run test:e2e`.

---

## 6. Ключевые файлы и папки

| Что | Где |
|-----|-----|
| Конфиг фронта | `vite.config.ts`, `tailwind.config.js`, `postcss.config.js` |
| Точка входа фронта | `index.html`, `main.tsx`, `App.tsx` |
| Store и API | `store.ts`, `api/client.ts`, `api/contracts.ts`, `api/mock.ts` |
| Типы | `types.ts` |
| Локали | `locales/ru.json`, `locales/en.json` |
| Роутинг и доступ | `config/roleAccess.ts`, маршруты в `App.tsx` |
| Бэкенд точка входа | `backend/src/main.ts` |
| Модули бэкенда | `backend/src/modules/` |
| Схема БД | `backend/prisma/schema.prisma` |
| Сид | `backend/prisma/seed.ts` |
| Деплой | `deploy/`, `docker-compose.yml` |
| Документация | `docs/`, `PROJECT_STATUS_AND_PLAN.md`, `ORG_ORGANIZER_TODO.md` |

---

*Документ обновлён под актуальную версию проекта после реализации плана «Полезные функции и полная реализация» и дорожной карты качества.*
