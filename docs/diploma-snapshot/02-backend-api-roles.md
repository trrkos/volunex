# 02. Backend API And Roles

## Backend Modules

`backend/src/modules/app.module.ts` imports the main domain modules. The table below groups the important ones for the diploma report.

| Module | Назначение | Основные endpoints / функции |
|---|---|---|
| Auth | Регистрация, login, refresh/logout, reset password, текущий пользователь | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `GET /auth/me` |
| Users | Профиль пользователя | `GET /users/me`, `PATCH /users/me`, `GET /users/:id` |
| Organizations | Организации, команда, приглашения | `POST /organizations`, `GET /organizations/top`, `GET /organizations/:id`, members/invites endpoints |
| Org Verification | Проверка организации | `POST /org-verification`, `PATCH /org-verification/:id/status`, `GET /org-verification` |
| Opportunities | Каталог, карточка, создание/редактирование, search/semantic search | `GET /opportunities`, `GET /opportunities/:id`, `POST /opportunities`, `PATCH /opportunities/:id`, `POST /opportunities/search`, `POST /opportunities/search/semantic` |
| Applications | Подача заявки, отмена, статус, conversation | `POST /opportunities/:opportunityId/apply`, `GET /applications`, `PATCH /applications/:id/status`, `POST /applications/:id/conversation` |
| Conversations/Messages | Inbox и переписка | `GET /conversations`, `GET /conversations/:id`, `GET/POST /conversations/:id/messages`, `PATCH /conversations/:id/read` |
| Reviews | Отзывы и sentiment summary | `POST /reviews`, `GET /reviews/opportunity/:opportunityId`, `GET /reviews/opportunity/:opportunityId/sentiment` |
| Recommendations | Персональные рекомендации | `GET /recommendations` |
| Assistant | Волонтёрский RAG/intent assistant | `POST /assistant/chat` |
| Moderation | Жалобы, очередь, назначение, решение | `GET /moderation/reports`, `POST /moderation/reports`, `PATCH /moderation/reports/:id`, `PATCH /moderation/reports/:id/assign` |
| Admin | Пользователи, роли, настройки, ML settings, visibility | `GET /admin/users`, `PATCH /admin/users/:id/role`, `GET/PATCH /admin/settings`, `GET/POST /admin/ml-settings` |
| Notifications | Уведомления пользователя | `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` |
| Hours | Учёт часов | `POST /hours`, `GET /hours`, `PATCH /hours/:id/status` |
| Certificates | Сертификаты часов | `POST /certificates/generate`, `GET /certificates`, `GET /certificates/verify/:id`, `GET /certificates/:id/pdf` |
| Export | Admin exports | `GET /admin/export/applications`, `GET /admin/export/hours` |
| Audit/Analytics | Audit log, product events, analytics | `GET /admin/audit`, analytics endpoints under `/analytics` and `/admin/analytics` |
| Health | Healthcheck backend/services | `GET /health` |
| ML-related feature modules | Predictions, DNA, crisis, mission, scheduling, tagging | Domain endpoints under `/predictions`, `/dna`, `/crisis`, `/mission`, `/scheduling` |

## API Inventory By Area

### Public / Guest

- `GET /opportunities`
- `GET /opportunities/:id`
- `POST /opportunities/search`
- `POST /opportunities/search/semantic`
- `GET /organizations/top`
- `GET /reviews/opportunity/:opportunityId`
- `GET /certificates/verify/:id`
- auth endpoints

### Volunteer

- Apply/cancel application.
- View own applications and journey.
- Send/read conversation messages.
- Get recommendations.
- Use assistant/search.
- Submit reviews.
- Submit hour entries.
- Join challenges/groups/mentorship.

### Organizer

- Create/update opportunities.
- Review application candidates and change status.
- Use organizer inbox/conversations.
- Manage org team/invites and quick replies.
- Submit org verification.
- Approve/reject hours.
- View organizer analytics.

### Moderator/Admin

- View and process moderation reports.
- Assign moderation reports.
- Admin additionally manages users, roles, platform settings, org verification, audit, exports and ML settings.

## Роли

Prisma enum `UserRole`:

```text
GUEST
VOLUNTEER
ORGANIZER
ADMIN
MODERATOR
```

Organization member enum `OrgMemberRole`:

```text
OWNER
MANAGER
RECRUITER
CONTENT
VIEWER
```

## Описание Ролей

| Роль | Описание |
|---|---|
| GUEST | Неподтверждённый/публичный пользователь. Может смотреть публичные страницы и каталог, но не выполнять защищённые действия. |
| VOLUNTEER | Волонтёр. Может подавать заявки, вести переписку, получать рекомендации, пользоваться assistant, вести часы, отзывы и профиль. |
| ORGANIZER | Организатор. Может создавать возможности, работать с кандидатами, inbox, командой организации и аналитикой. |
| MODERATOR | Модератор. Может обрабатывать жалобы и очередь модерации. |
| ADMIN | Администратор. Имеет доступ к admin-разделам, пользователям, ролям, настройкам, audit/export/org verification. |

## Access Matrix

| Функция | Guest | Volunteer | Organizer | Moderator | Admin |
|---|---:|---:|---:|---:|---:|
| Просмотр landing/catalog/detail/map | да | да | да | да | да |
| Подача заявки | нет | да | нет | нет | да/служебно |
| Рекомендации | нет | да | да | да | да |
| Assistant / AI-search | частично/публичный search | да | да | да | да |
| Создание/редактирование возможности | нет | нет | да | нет | да |
| Управление заявками | нет | нет | да | нет | да |
| Inbox/conversations | нет | да | да | да/по доступу | да |
| Отзывы | нет | да | ограниченно | нет | да |
| Учёт часов | нет | да | approve/reject | нет | да |
| Модерация жалоб | нет | нет | нет | да | да |
| Admin users/settings/audit/export | нет | нет | нет | нет | да |

## Guards And Decorators

| Code | Назначение |
|---|---|
| `JwtAuthGuard` | Требует валидный JWT. |
| `OptionalJwtGuard` | Позволяет публичный доступ, но добавляет пользователя в request при наличии валидного JWT. |
| `RolesGuard` | Проверяет role metadata и `request.user.role`. |
| `@Roles(...)` | Декоратор ролей для protected endpoints. |
| `@CurrentUser()` | Достаёт текущего пользователя из request. |
| Global `ThrottlerGuard` | Ограничивает частоту запросов через throttler/Redis. |

## Notes For Report

- Backend продолжает содержать legacy `RpcApiController` under `/api/*`, но он помечен как deprecated/API excluded and should be presented as compatibility layer, not primary architecture.
- Main public/catalog flows use REST endpoints from domain modules.
- Admin/moderator/organizer actions are guarded at controller level by JWT + roles.
