# Аудит безопасности Volunex

Дата: 2025-02-28. Проверка по чек-листу: секреты, аутентификация, инъекции, сеть, заголовки, nginx, логика приложения, зависимости.

---

## 1. Секреты и конфиги

| Пункт | Статус | Детали |
|-------|--------|--------|
| .env не в Git | ОК | `.gitignore`: `.env`, `.env.*`, `backend/.env` (строки 16–19). |
| Нет захардкоженных паролей/токенов в коде | ОК | В `backend/prisma/seed.ts` — тестовые пароли для seed (допустимо). В `constants.ts` — `token: 'inv_demo_token_1'` для мока (не секрет). В e2e-тестах — тестовые пароли, не прод. |
| JWT_ACCESS_SECRET / JWT_REFRESH_SECRET не дефолтные | ОК | В коде нет дефолтов "secret"/"123"/"changeme". Значения берутся из env; при отсутствии — `throw new Error('JWT_ACCESS_SECRET is required')` (`backend/src/modules/auth/strategies/jwt.strategy.ts`, `auth.module.ts`, и др.). В `.env.example` — плейсхолдеры «длинная_случайная_строка». |
| Seed-пароли помечены как тестовые | ОК | `deploy/WHITELIST.md`: таблица паролей seed, явно «Пароль по умолчанию», «Смени пароль после первого входа», «тестовой учётке». |
| DATABASE_URL, REDIS_URL, S3 не в клиенте | ОК | В фронте нет `VITE_`-переменных с секретами. `api/client.ts` использует относительные URL или `VITE_API_BASE_URL` (только базовый URL для запросов, не секреты). |

---

## 2. Аутентификация и авторизация

| Пункт | Статус | Детали |
|-------|--------|--------|
| Защищённые эндпоинты используют JwtAuthGuard | ОК | Контроллеры: `applications`, `conversations`, `files`, `hours`, `messages`, `notifications`, `opportunities` (частично), `organizations`, `admin`, `audit`, `moderation`, `org-verification` — везде `JwtAuthGuard`. RPC (`rpc-api.controller.ts`) — `OptionalJwtGuard`, внутри каждого метода проверка `if (!user) throw new UnauthorizedException`. |
| RolesGuard для админ/модератор методов | ОК | `admin.controller.ts`, `audit.controller.ts`, `moderation.controller.ts`, `org-verification.controller.ts`, `opportunities.controller.ts` (часть маршрутов) — `@UseGuards(JwtAuthGuard, RolesGuard)` и `@Roles()`. RPC: для `listAuditEvents`, `setUserRole`, `setUserStatus`, `updatePlatformSettings`, `setVisibility`, `setOrgVerificationStatus` проверка `user.role === UserRole.ADMIN` или аналог. |
| Refresh-токены: инвалидация при логауте, TTL | ОК | **Исправлено:** POST `/auth/logout` (LogoutDto: refreshToken) и POST `/auth/logout-all`; в auth.service — logout(userId, refreshToken) и logoutAll(userId). Фронт при выходе вызывает logoutFromServer(), затем очищает оба токена. Throttle на logout: 10/мин. Ротация refresh уже была. TTL через JWT_REFRESH_TTL (7d). |
| Пароли: bcrypt, salt rounds >= 10 | ОК | `backend/src/modules/auth/auth.service.ts`: `const SALT_ROUNDS = 10`, `bcrypt.hash(..., SALT_ROUNDS)`. |
| Сброс пароля: одноразовый токен, срок, удаление после использования | ОК | `auth.service.ts`: `PasswordResetToken` с `expiresAt` (1 час), после `resetPassword` — `deleteMany({ where: { userId } })`. |
| Нет эндпоинтов, возвращающих password_hash | ОК | Все ответы с пользователем: `select` без `passwordHash` (users.service — явный select; admin — `USER_SELECT` без passwordHash; auth — toAuthUser без пароля). Login/register возвращают только токены и `user` без пароля. |

---

## 3. Инъекции и валидация

| Пункт | Статус | Детали |
|-------|--------|--------|
| ValidationPipe глобально, class-validator | ОК | `main.ts`: `app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }))`. DTO с `class-validator` используются в контроллерах и RPC (тело запроса). |
| Нет raw SQL без параметризации | ОК | Единственный raw — `backend/src/modules/health/health.service.ts`: `this.prisma.$queryRaw\`SELECT 1\`` (шаблонный литерал без подстановки пользователя). |
| Нет eval/Function/exec с пользовательским вводом | ОК | Поиск по коду: вхождений нет. |
| Загрузка файлов: тип, размер, имя | ОК | `files.service.ts`: проверка `dto.size` против `maxUploadSizeBytes`, `allowedMimeTypes` (MIME), ключ S3 строится из `entityType`, `entityId`, `shortId()`, расширение из имени — путь не подставляется от пользователя целиком. Расширение берётся из `dto.name` — при желании можно ужесточить whitelist расширений. |
| Presigned URL только для авторизованных | ОК | `files.controller.ts`: `@UseGuards(JwtAuthGuard)`; `getPresignedUploadUrl(dto, _userId)` и `confirmAttachment` вызываются с `userId` из JWT; `assertCanAttachToEntity` проверяет принадлежность entity пользователю. |

---

## 4. Сетевая безопасность

| Пункт | Статус | Детали |
|-------|--------|--------|
| CORS_ORIGIN не "*" в проде | ОК | `main.ts`: при `NODE_ENV === 'production'` и `origin === '*'` выводится предупреждение. Значение берётся из env; в `docker-compose.yml` — `CORS_ORIGIN: ${CORS_ORIGIN:-http://45.66.118.144}`. |
| Helmet подключён глобально | ОК | `main.ts`: `app.use(helmet())`. |
| Rate limiting (Throttler) | ОК | `app.module.ts`: `ThrottlerModule.forRoot([{ name: 'default', ttl: 60000, limit: 100 }])`. Auth: `auth.controller.ts` — `@Throttle({ default: { limit: 10, ttl: 60000 } })` на login/register, limit 5 на requestPasswordReset. |
| Postgres/Redis не проброшены наружу | ОК | `docker-compose.yml`: у сервисов `postgres` и `redis` нет секции `ports`; доступ только внутри Docker-сети. |
| WebSocket: авторизация при подключении | ОК | `backend/src/modules/chat/chat.gateway.ts`: в `handleConnection` проверяется `handshake.auth.token` или `handshake.query.token`, `jwt.verify(token)`; при ошибке или отсутствии sub — `client.disconnect()`. |

---

## 5. HTTP-заголовки и cookies

| Пункт | Статус | Детали |
|-------|--------|--------|
| JWT не в localStorage | РИСК | JWT access хранится в `localStorage` (`api/client.ts`: `AUTH_TOKEN_KEY = 'volunex_access_token'`, `localStorage.getItem`/`setItem`). При XSS возможна кража токена. Рекомендация: в перспективе httpOnly cookie для access (или короткий TTL + refresh в httpOnly). |
| HttpOnly/Secure для cookies | НЕ НАЙДЕНО | Cookies для авторизации не используются; JWT только в заголовке Authorization и в localStorage. |
| Content-Security-Policy | НЕ НАЙДЕНО | Helmet по умолчанию может добавлять CSP; в nginx для статики заголовки безопасности не заданы. |
| X-Frame-Options, X-Content-Type-Options | ОК | Helmet выставляет эти заголовки для ответов backend. Статика от nginx — без них (рекомендация: добавить в nginx). |

---

## 6. Nginx

| Пункт | Статус | Детали |
|-------|--------|--------|
| HTTPS, TLS 1.2+ | ОК | Слушатель 443 ssl, редирект с 80 на 443. Явного `ssl_protocols TLSv1.2 TLSv1.3` нет — используются дефолты nginx (обычно уже TLS 1.2+). Рекомендация: задать явно. |
| HTTP → HTTPS | ОК | `return 301 https://$host$request_uri;` в server listen 80. |
| Нет directory listing | ОК | `autoindex` не включён (по умолчанию off). |
| Нет доступа к .env, .git, node_modules | ОК | `location ~ /\.env { deny all; return 404; }`. Корень статики — `/usr/share/nginx/html` (сборка фронта), .git/node_modules там не отдаются. Рекомендация: добавить `location ~ /\.git { deny all; }`. |
| Заголовки безопасности в nginx | РЕКОМЕНДАЦИЯ | Для статики не заданы X-Frame-Options, X-Content-Type-Options, Referrer-Policy. Их отдаёт backend (Helmet); для HTML/JS можно продублировать в nginx. |
| Proxy-заголовки | ОК | `proxy_set_header Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`, `Upgrade`, `Connection` для проксирования на backend. |

---

## 7. Логика приложения

| Пункт | Статус | Детали |
|-------|--------|--------|
| Пользователь не может менять чужие данные | ОК | Примеры: `applications.service.ts` — cancel только если `application.volunteerId === userId`; updateStatus только organizer/orgMember; `opportunities.service.ts` — update только organizer или orgMember; `users.service.ts` — updateMe по userId из JWT; `conversations`, `messages`, `hours`, `files` — проверка участника/владельца. |
| Организатор видит заявки только своих инициатив | ОК | **Исправлено:** в `rpc-api.controller.ts` для `listApplications` volunteerId/organizerId подставляются из JWT: при роли VOLUNTEER — только `volunteerId: user.id`, при роли ORGANIZER — только `organizerId: user.id`; для ADMIN/MODERATOR допустимы параметры из запроса (админка). |
| Модератор/админ только по ролям | ОК | Admin- и moderation-методы защищены RolesGuard и проверками `user.role === UserRole.ADMIN` (и т.п.) в RPC. |
| Нет mass assignment (role при регистрации/профиле) | ОК | Регистрация: `RegisterDto` содержит `role`, но `auth.service.ts` — `ALLOWED_REGISTER_ROLES = [VOLUNTEER, ORGANIZER]`, при ином значении — Forbidden. UpdateMe: в DTO нет поля `role`, только профильные поля. |
| Пагинация ограничена | ОК | В сервисах везде `Math.min(query.limit ?? 20, 100)` (или 50 для сообщений); RPC передаёт limit из запроса, но сервисы ограничивают сверху. |

---

## 8. Зависимости

| Пункт | Статус | Детали |
|-------|--------|--------|
| npm audit (корень) | ПРОБЛЕМА | 1 high: rollup 4.x — Arbitrary File Write via Path Traversal (GHSA-mw96-cpmx-2vgc). Рекомендация: `npm audit fix` в корне. |
| npm audit (backend) | ПРОБЛЕМА | 27 уязвимостей (7 high): fast-xml-parser (stack overflow), multer (DoS). Исправление части — `npm audit fix`; для остальных может потребоваться обновление мажорных версий (audit предлагает --force с breaking changes). |
| Подозрительные/устаревшие пакеты | ОК | Подозрительных записей в package.json не выявлено; версии NestJS 11, Prisma 6, React 19 и т.д. актуальные. |

---

## Сводка

### Критические (исправить немедленно)

- ~~**IDOR в listApplications**~~ — **исправлено:** в RPC подставляются `volunteerId`/`organizerId` из JWT для ролей VOLUNTEER/ORGANIZER.

### Средние (исправить до продакшена)

1. **Refresh-токен при логауте** — при выходе с клиента refresh не инвалидируется. Добавить эндпоинт logout (принимать refresh-токен и удалять его в БД/Redis).
2. **npm audit** — закрыть high в корне (rollup) и в backend (fast-xml-parser, multer и др.) в разумные сроки.

### Рекомендации (улучшения)

1. **JWT в localStorage** — риск при XSS. Рассмотреть переход на короткий TTL access + refresh в httpOnly cookie или как минимум документировать риск.
2. **Nginx:** явно задать `ssl_protocols TLSv1.2 TLSv1.3`; добавить `location ~ /\.git { deny all; }`; при желании — единые заголовки безопасности (X-Frame-Options, X-Content-Type-Options, Referrer-Policy) для статики.
3. **listConversations** — в сервисе уже стоит `OR: [{ volunteerId: userId }, { organizerId: userId }]`, поэтому пользователь видит только свои диалоги; дополнительные фильтры из запроса лишь сужают выборку. При желании можно явно подставлять volunteerId/organizerId из JWT по роли для единообразия.
