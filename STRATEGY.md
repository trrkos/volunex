# Volunex — Стратегия разработки

## 1. Текущее состояние проекта

### Стек
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, Zustand, Framer Motion, Recharts, Leaflet
- **Роутинг:** React Router DOM 7 (HashRouter)
- **i18n:** react-i18next (ru/en)
- **Backend:** NestJS заготовка (`backend/src/`)
- **API-слой:** mock-клиент с контрактами (`api/client.ts`, `api/contracts.ts`, `api/mock.ts`)

### Что уже реализовано (фронт)
| Экран | Волонтёр | Организатор | Админ | Модератор |
|---|---|---|---|---|
| Лендинг | ✅ | ✅ | — | — |
| Регистрация / Вход | ✅ | ✅ | ✅ | ✅ |
| Онбординг | ✅ | ✅ | — | — |
| Дэшборд | ✅ | ✅ | ✅ | — |
| Каталог (Найти дело) | ✅ | ✅ | — | — |
| Карточка дела | ✅ | ✅ | — | — |
| Отклик (1-click + анкета) | ✅ | — | — | — |
| Мой путь (заявки/инициативы) | ✅ | ✅ | — | — |
| Сообщения (чат) | ✅ | ✅ (CRM) | — | — |
| Карта добра (Leaflet) | ✅ | ✅ | — | — |
| Часы и сертификаты | ✅ | — | — | — |
| Рекомендации | ✅ (заглушка) | — | — | — |
| Настройки профиля | ✅ | ✅ | — | — |
| Публичный профиль | ✅ | ✅ | — | — |
| Верификация организации | — | ✅ | ✅ | — |
| Управление кандидатами | — | ✅ | — | — |
| Команда организации | — | ✅ | — | — |
| Org Inbox (SLA, назначения) | — | ✅ | — | — |
| Модерация | — | — | ✅ | ✅ |
| Админ-панель | — | — | ✅ | — |

### Сильные стороны
- Единый дизайн-язык, анимации, типографика
- API-контракты уже описаны — бекенд подключится без ломки UI
- Ролевая модель (RBAC) на фронте готова
- Пагинация курсорная (контракт есть)
- i18n на двух языках

---

## 2. Замечания по фронту (подробно)

### 2.1 Нотификации
**Проблема:** пользователь не узнаёт о событиях (одобрение заявки, новое сообщение, изменение статуса).  
**Решение:**
- Компонент `NotificationCenter` (колокольчик в Navbar)
- Модель: `{ id, userId, type, title, body, link, read, createdAt }`
- Типы: `APPLICATION_STATUS_CHANGED`, `NEW_MESSAGE`, `OPPORTUNITY_UPDATE`, `SYSTEM`
- На фронте — Zustand-слайс `notifications[]` + badge-счётчик
- На бекенде — SSE или WebSocket канал
- Email-дайджест (опционально, через очередь)

### 2.2 Отзывы и рейтинги
**Проблема:** нет механизма доверия между участниками.  
**Решение:**
- После `COMPLETED` — предлагать оставить отзыв (1–5 звёзд + текст)
- Модель: `{ id, authorId, targetId, targetType: 'USER' | 'ORGANIZATION', rating, text, opportunityId, createdAt }`
- Средний рейтинг на публичном профиле и в карточке организации
- Модерация отзывов (флаги)

### 2.3 Загрузка файлов
**Проблема:** `URL.createObjectURL` + фейковый прогресс.  
**Решение:**
- Presigned URL → S3/MinIO
- Сервис `FileUploadService` на бекенде
- На фронте: реальный `XMLHttpRequest` или `fetch` с `onUploadProgress`
- Модель: `{ id, userId, bucket, key, originalName, mimeType, size, url, createdAt }`

### 2.4 Реальный чат (WebSocket)
**Проблема:** сообщения не приходят в реальном времени.  
**Решение:**
- WebSocket Gateway (NestJS `@WebSocketGateway`)
- Событие `message:new` → обновление Zustand
- Событие `typing` → индикатор «печатает...»
- Fallback: polling каждые 10 сек

### 2.5 Error Boundaries
**Проблема:** любой краш роняет всё приложение.  
**Решение:**
- `ErrorBoundary` компонент-обёртка на уровне роутов
- Красивый fallback UI: «Что-то пошло не так» + кнопка «Обновить»
- Логирование ошибок (Sentry или аналог)

### 2.6 Тесты
**Проблема:** ноль тестов.  
**Минимум:**
- Vitest + React Testing Library
- Smoke-тесты: роутинг, рендер ключевых страниц
- Unit-тесты: store actions (apply, cancel, send message)
- E2E: Playwright — основной flow (регистрация → отклик → сообщение)

### 2.7 Восстановление пароля
- Экран «Забыли пароль?» → ввод email → токен → новый пароль
- На бекенде: `POST /auth/forgot-password`, `POST /auth/reset-password`

### 2.8 SEO / SSR
- HashRouter не индексируется поисковиками
- Если нужен органический трафик: перейти на BrowserRouter + SSR (Next.js / Remix)
- Если не нужен (закрытая платформа): оставить как есть

---

## 3. Карта — рекомендации по провайдеру

### Текущее состояние
Leaflet + OpenStreetMap стандартные тайлы (`tile.openstreetmap.org`). Выглядит утилитарно.

### Рекомендации (бесплатно / условно-бесплатно)

| Провайдер | Стиль | Бесплатный лимит | Как подключить |
|---|---|---|---|
| **MapTiler** | Красивые стили (Streets, Topo, Dataviz, Outdoor) | 100k загрузок/мес | Заменить `TileLayer` URL на `https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=YOUR_KEY` |
| **Stadia Maps** (Stamen) | Watercolor, Toner, Terrain — стильные карты | 200k/мес | `https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png` |
| **CartoDB / CARTO** | Positron (светлая), Dark Matter (тёмная) — минималистичные | Без лимита | `https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png` |
| **Thunderforest** | OpenCycleMap, Transport, Landscape | 150k/мес | С API-ключом |

### Моя рекомендация
**CartoDB Positron** — бесплатно, без ключа, минималистичный стиль, идеально подходит под ваш stone-palette дизайн:

```
https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png
```

Или **MapTiler Streets** — если хочется более детализированную и цветную карту. Бесплатный ключ на 100k запросов в месяц (для MVP более чем достаточно).

---

## 4. Полный план разработки

### Фаза 1: Завершение фронта (1–2 недели)
- [ ] Нотификации (UI + Zustand-слайс)
- [ ] Отзывы (UI после завершения)
- [ ] Error Boundaries
- [ ] Восстановление пароля (UI)
- [ ] Замена тайлов карты на CartoDB/MapTiler
- [ ] Smoke-тесты (Vitest)
- [ ] Адаптив: чат и карта на мобильных
- [ ] Онбординг-подсказки (первая сессия)

### Фаза 2: Backend — ядро (2–4 недели)
**Стек:** NestJS, PostgreSQL, Prisma (или TypeORM), Redis, S3

#### Модули:
1. **Auth** — JWT access + refresh, bcrypt, email verification, forgot/reset password
2. **Users** — CRUD, роли, профили, аватары
3. **Opportunities** — CRUD, фильтры, курсорная пагинация, полнотекстовый поиск (pg_trgm или Meilisearch)
4. **Applications** — create, cancel, status transitions (state machine)
5. **Conversations** — CRUD, messages, WebSocket gateway
6. **Files** — presigned upload to S3/MinIO, metadata в БД
7. **Notifications** — создание, SSE/WS доставка, email очередь (BullMQ)
8. **Reviews** — create, list, средний рейтинг
9. **Hours** — CRUD, подтверждение организатором, сертификаты (PDF генерация)
10. **Organizations** — верификация, команда, приглашения
11. **Moderation** — жалобы, скрытие контента, бан
12. **Admin** — управление пользователями, настройки платформы, аудит

#### Схема БД (ключевые таблицы):
```
users, organizations, org_members, org_invites
opportunities, applications, application_form_data
conversations, messages, attachments
notifications
reviews
hour_entries, certificates
moderation_reports
org_verifications
audit_events, product_events
platform_settings
```

#### Инфраструктура:
- Docker Compose: postgres, redis, minio, app
- Миграции: Prisma migrate
- Seed: начальные данные для разработки

### Фаза 3: Интеграция фронт ↔ бек (1–2 недели)
- Заменить `api/mock.ts` на реальные HTTP-вызовы в `api/client.ts`
- Подключить WebSocket для чата и нотификаций
- Реальный upload файлов
- Авторизация: хранение токенов, refresh-логика, interceptor

### Фаза 4: Качество и деплой (1–2 недели)
- E2E тесты (Playwright)
- CI/CD (GitHub Actions)
- Деплой: VPS (Docker) или Vercel (фронт) + Railway/Render (бек)
- Мониторинг: Sentry (ошибки), Prometheus + Grafana (метрики) или простой healthcheck
- Бэкапы БД

### Фаза 5: Рост (после запуска)
- Рекомендательная система (ML или rule-based)
- Push-уведомления (Firebase FCM)
- PWA (offline, install prompt)
- Аналитика (PostHog или Plausible)
- A/B тесты
- Мобильное приложение (React Native или Capacitor)

---

## 5. Промт для дальнейшей работы в Cursor

Ниже — промт, который можно вставить в начало нового чата для контекста:

```
Проект: Volunex — платформа для волонтёрства.

Стек фронта: React 19 + TypeScript + Vite + Tailwind CSS 4 + Zustand + Framer Motion + Leaflet + Recharts + react-i18next (ru/en).
Стек бекенда (планируемый): NestJS + PostgreSQL + Prisma + Redis + S3/MinIO + WebSocket.

Структура:
- /components — страницы и виджеты
- /components/ui — переиспользуемые UI-компоненты
- /components/admin — админ-панель
- /api — клиент, контракты, mock, ошибки
- /store.ts — Zustand (единый стор)
- /types.ts — все типы и enum'ы
- /constants.ts — mock-данные
- /locales — ru.json, en.json
- /utils — утилиты (cn, geo, files, apiError)
- /backend — NestJS заготовка

Роли: VOLUNTEER, ORGANIZER, ADMIN, MODERATOR.
API-контракты уже описаны в api/contracts.ts — бекенд должен реализовать эти интерфейсы.
Mock-клиент в api/mock.ts имитирует все операции — при подключении бекенда заменяется на реальные HTTP-вызовы в api/client.ts.

Принципы:
- SOLID, KISS
- Код готов к подключению бекенда без ломки UI
- Курсорная пагинация
- Все тексты через i18n
- Ответы на русском языке
```

---

## 6. Архитектура API-слоя (уже заложена)

```
api/
├── client.ts      ← интерфейс ApiClient + getApiClient()
├── contracts.ts   ← типы запросов/ответов (ListOpportunitiesRequest и т.д.)
├── errors.ts      ← ApiError class
├── mock.ts        ← MockApiClient implements ApiClient
└── index.ts       ← реэкспорт
```

При подключении бекенда:
1. Создать `RealApiClient implements ApiClient`
2. Внутри — `fetch`/`axios` вызовы к NestJS
3. В `getApiClient()` переключить на `RealApiClient`
4. Фронт не меняется ни на строчку

Это главное архитектурное преимущество проекта — **контракт зафиксирован, реализация подменяется**.
