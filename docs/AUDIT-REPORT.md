# Полный аудит проекта Volunex

**Обновление:** после аудита реализован сброс пароля (токены в БД, REST `/auth/request-password-reset`, `/auth/reset-password`), добавлена расширяемая точка для email (`PASSWORD_RESET_MAILER`). Актуальный план «что доделать» и оценка прогресса — в [docs/ROADMAP.md](ROADMAP.md).

Оценка по состоянию кодовой базы, документации (`docs/backend-implementation-plan.md`, `docs/backend-readiness.md`, `docs/backend-architecture.md`) и лучшим практикам. Проценты — доля выполненных критериев внутри каждой сферы.

---

## 1. Бэкенд по плану (Steps 1–22)

**Базовый уровень (Steps 1–4): ~95%**

| Шаг | Статус | Комментарий |
|-----|--------|-------------|
| 1. Project init & base | Готово | NestJS 11, ConfigModule с валидацией env, ValidationPipe, HttpExceptionFilter, Health (GET + validate-test), CORS, helmet, `.env.example` есть. Swagger не подключался (опционально). |
| 2. Prisma & Health | Готово | Схема, миграции, PrismaModule, HealthService + HealthController (GET /health → DB + Redis). |
| 3. Common (guards, decorators) | Готово | JwtAuthGuard, RolesGuard, OptionalJwtGuard, @CurrentUser(), @Roles(), ApiError/HttpExceptionFilter с code. |
| 4. Auth | Готово | Register, login, refresh; JWT payload; DTO с class-validator; passwordHash не уходит в ответе; AuthController в DI. |

**Доменные модули (Steps 5–19): ~85%**

| Шаг | Статус | Комментарий |
|-----|--------|-------------|
| 5. Users | Готово | GET/PATCH /users/me, GET /users/:id; сервис + контроллер. |
| 6. Organizations | Готово | CRUD, members, invites, accept; контроллер + сервис. |
| 7. Opportunities | Готово | CRUD, list с фильтрами/пагинацией; RPC + REST. |
| 8. Applications | Готово | apply, cancel, list, updateStatus; создание Conversation. |
| 9. Conversations | Готово | list, get one; org meta/assignment. |
| 10. Messages | Готово | send, list, mark read. |
| 11. Chat WebSocket | Готово | ChatGateway, join по conversationId, typing, message:new. |
| 12. Notifications | Готово | list, mark read, read-all; создание и доставка. |
| 13. Files | Готово | presigned-url, confirm; S3 (опционально). |
| 14. Hours & Certificates | Готово | add entry, set status, list; generate certificate. |
| 15. Org verification | Готово | submit, setStatus, list (admin). |
| 16. Moderation | Готово | reports list, setStatus, assign. |
| 17. Audit | Готово | create, list (admin); вызовы из Admin, RpcApi. |
| 18. Analytics | Готово | track, list (admin). |
| 19. Admin | Готово | setUserRole, setUserStatus, settings, opportunity visibility, list users. |

**Интеграция и инфра (Steps 20–22): ~75%**

| Шаг | Статус | Комментарий |
|-----|--------|-------------|
| 20. RPC API gateway | Готово | RpcApiController, POST /api/:action, OptionalJwtGuard, маппинг под контракты. |
| 21. Redis | Частично | RedisModule есть; health проверяет Redis; refresh-токены в БД + кэш в Redis при включённом REDIS_URL; Throttler — in-memory (для мульти-инстанс нужен Redis storage). |
| 22. Seed & platform settings | Готово | Seed: PlatformSettings + тестовый админ (роль ADMIN при повторном запуске). |

**Исключения по функционалу:**

- **Сброс пароля:** `requestPasswordReset` и `resetPassword` в RPC — заглушки (всегда `{ sent: true }` / `{ ok: true }`). Реальной отправки письма и проверки токена нет.

**Итог по бэкенд-плану: ~88%** (все шаги есть, 1 крупная заглушка — password reset; Redis для Throttler при мульти-инстанс не настроен).

---

## 2. Фронтенд и интеграция с бэкендом

**По чек-листу backend-readiness: ~95%**

| Критерий | Статус |
|----------|--------|
| Контракты login/register | Есть (LoginRequest/Result, RegisterRequest/Result). |
| api/client: login, register в HTTP-режиме | Реализованы, вызовы на /auth/login, /auth/register. |
| Токен: хранение + заголовок | localStorage + in-memory; Authorization: Bearer в rpc(). |
| setAuthToken / clearAuthToken после логина/логаута | Есть; store вызывает api.login/register и устанавливает токен. |
| 401 → logout | В rpc() при 401 вызывается onUnauthorizedCb; в App.tsx setOnUnauthorized(store.logout). |
| Остальные методы через api/client | Все методы идут через getApiClient(), в HTTP — на POST /api/:action с Bearer. |

**Не закрыто:** refresh token на фронте не используется при истечении access (нет автоматического refresh при 401 и повторной попытки запроса).

**Итог по интеграции: ~95%.**

---

## 3. Безопасность

**Оценка: ~78%**

| Критерий | Статус | Комментарий |
|----------|--------|-------------|
| Пароли | Ок | bcrypt, не возвращаются в ответах; валидация длины в DTO. |
| JWT | Ок | Access + refresh; секреты из env; TTL в конфиге. |
| CORS | Ок | Настраивается через CORS_ORIGIN (в dev часто *). |
| Helmet | Ок | Подключён глобально. |
| Rate limit (auth) | Ок | ThrottlerGuard на login/register (лимит 10/мин). |
| Валидация входных данных | Ок | ValidationPipe (whitelist, transform), class-validator в DTO. |
| RBAC | Ок | RolesGuard, @Roles(); защищённые эндпоинты по ролям. |
| Секреты в коде | Ок | Нет хардкода; env через ConfigService/validateEnv. |
| .env в репо | Ок | Есть .env.example, сами .env не коммитятся (по умолчанию в .gitignore). |
| Сброс пароля | Не готово | Заглушки; нет токенов сброса, нет отправки email — риск обхода или неверного UX. |
| Инвалидация сессий при смене роли/статуса | Частично | При setUserStatus (SUSPENDED/DELETED) желательно инвалидировать refresh в БД/Redis; нужно проверить реализацию. |
| Throttler при мульти-инстанс | Нет | In-memory; при нескольких инстансах лимиты не общие (нужен Redis storage). |
| Зависимости (npm audit) | Не проверялось | Рекомендуется запустить npm audit и закрыть критичные/высокие. |

**Итог по безопасности: ~78%.**

---

## 4. Качество кода и надёжность

**Оценка: ~45%**

| Критерий | Статус | Комментарий |
|----------|--------|-------------|
| Тесты бэкенда | Нет | В backend нет скрипта test, нет *.spec.ts / e2e. |
| Тесты фронта | Есть инфра | Vitest в package.json; наличие и прохождение тестов не проверялись. |
| Линтеры | Не проверялось | ESLint/Prettier могут быть; явных конфигов в обзоре не видно. |
| Типизация | Ок | TypeScript на бэкенде и фронте; контракты общие. |
| Обработка ошибок | Ок | Единый HttpExceptionFilter (message, code, statusCode); ApiError на фронте. |
| Логирование | Минимально | Нет структурированного лога (например, pino); только часть console.error в auth. |
| Документация API | Нет | Swagger/OpenAPI не подключён. |

**Итог по качеству: ~45%** (сильно тянет вниз отсутствие тестов на бэкенде).

---

## 5. Production readiness и DevOps

**Оценка: ~50%**

| Критерий | Статус | Комментарий |
|----------|--------|-------------|
| Docker/окружение | Частично | docker-compose.dev.yml для Postgres; бэкенд/фронт обычно запускаются локально. |
| Миграции БД | Ок | Prisma migrate; seed описан. |
| Переменные окружения | Ок | validateEnv при старте; .env.example с комментариями. |
| Health check | Ок | GET /health (DB + Redis). |
| Мульти-инстанс | Частично | Redis опционален; Throttler не на Redis; WebSocket при нескольких инстансах — Redis adapter не проверялся. |
| CI/CD | Не проверялось | Нет явных пайплайнов в репо. |
| Мониторинг/метрики | Нет | Нет экспорта метрик (Prometheus и т.п.) и трейсинга. |

**Итог по production: ~50%.**

---

## 6. Сводная таблица по сферам

| Сфера | Готовность | Что осталось |
|-------|------------|--------------|
| Бэкенд по плану (Steps 1–22) | **~88%** | Реализовать сброс пароля (токен + email); при необходимости — Throttler на Redis для мульти-инстанс. |
| Фронт и интеграция с API | **~95%** | Опционально: автоматический refresh при 401 (refresh token). |
| Безопасность | **~78%** | Сброс пароля; инвалидация refresh при suspend/delete; Throttler на Redis; npm audit. |
| Качество (тесты, линт, док) | **~45%** | Тесты бэкенда (e2e/unit); прогнать тесты фронта; при желании — Swagger. |
| Production / DevOps | **~50%** | Полноценный Docker/сборка, CI/CD, метрики, при необходимости — Redis для Throttler и WS. |

---

## 7. Общий процент и приоритеты

**Условный «общий» прогресс по проекту (взвешенное среднее по сферам):**

- Если считать все сферы равными: (88 + 95 + 78 + 45 + 50) / 5 ≈ **71%**.
- Если делать акцент на «функционал и безопасность» (бэкенд 30%, интеграция 25%, безопасность 25%, качество 10%, production 10%): 0.30×88 + 0.25×95 + 0.25×78 + 0.10×45 + 0.10×50 ≈ **79%**.

**Рекомендуемый порядок доработок:**

1. **Критично:** реализовать сброс пароля (токен в БД/Redis, письмо или заглушка письма, эндпоинт сброса по токену).
2. **Важно:** тесты бэкенда (хотя бы e2e на health и auth); проверка и при необходимости исправление тестов фронта.
3. **Важно:** инвалидация refresh-токенов при setUserStatus(SUSPENDED/DELETED); при желании — npm audit.
4. **Желательно:** Throttler с Redis при мульти-инстанс; Swagger; логирование; CI и базовый production-сценарий (Docker, health в оркестраторе).

Аудит выполнен по коду и документации в репозитории; проценты носят оценочный характер и могут уточняться после проверки тестов и деплоя.
