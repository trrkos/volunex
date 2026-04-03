# Frontend (React-приложение «Добро»)

Документ описывает стек, роутинг, состояние (Zustand), API-слой, основные страницы, структуру бандла и SEO.

## Технологический стек

| Технология | Назначение |
|------------|------------|
| React 19 | UI, компоненты |
| Vite 6 | Сборка и dev-сервер |
| TypeScript | Типы |
| Tailwind CSS 4 | Стили |
| Framer Motion | Анимации и переходы |
| react-i18next / i18next | Локализация (ru/en) |
| react-router-dom | Роутинг (HashRouter) |
| Zustand | Глобальное состояние |
| Lucide React | Иконки |
| react-helmet-async | Meta-теги для SEO |

## Роутинг

Используется **HashRouter** (маршруты вида `/#/path`), чтобы приложение работало на статичном хостинге без настройки сервера. Защита по ролям: `RoleRoute` (allow: массив ролей), `ProtectedRoute` (любой авторизованный).

| Путь | Компонент | Кто может зайти |
|------|-----------|------------------|
| / | LandingPage | Все |
| /opportunities | OpportunitiesPage | Все |
| /opportunities/:id | OpportunityDetailsPage | Все |
| /opportunities/:id/apply | ApplyPage | VOLUNTEER |
| /map | MapPage | Все |
| /terms, /privacy | TermsPage, PrivacyPage | Все |
| /profile/:id | ProfilePublicPage | Все |
| /onboarding | OnboardingPage | VOLUNTEER, ORGANIZER |
| /login, /signup, /forgot-password, /reset-password, /suspended | Auth-страницы | Все |
| /app | Dashboard (volunteer) | VOLUNTEER |
| /app/completed | VolunteerCompletedPage | VOLUNTEER |
| /app/leaderboard | VolunteerLeaderboardPage | VOLUNTEER |
| /org | Dashboard (organizer) | ORGANIZER |
| /org/flow | OrganizerFlowPage | ORGANIZER |
| /org/opportunities/:id/applicants | ManageApplicantsPage | ORGANIZER |
| /org/team | OrgTeamPage | ORGANIZER |
| /org/inbox | OrgInboxPage | ORGANIZER |
| /org/verification | OrgVerificationPage | ORGANIZER, ADMIN |
| /org/stats | OrgStatsPage | ORGANIZER |
| /admin/* | AdminLayout + подстраницы (users, moderation, org-verification, settings, audit, analytics, ab-test, export) | ADMIN |
| /moderator | Redirect → /moderation | MODERATOR |
| /moderation, /moderation/stats, /moderation/my-actions | ModerationPage, ModerationStatsPage, ModerationMyActionsPage | ADMIN, MODERATOR |
| /my-reports | MyReportsPage | Любой авторизованный |
| /hours | HoursCertificatesPage | VOLUNTEER |
| /achievements | AchievementsPage | VOLUNTEER |
| /recommendations | RecommendationsPage | VOLUNTEER, ORGANIZER, ADMIN, MODERATOR |
| /settings, /me | SettingsPage, ProfileMePage | Авторизованный |
| /create-event, /org/opportunities/:id/edit | CreateEventPage | ORGANIZER |
| /my-projects | MyProjectsPage (редирект по роли) | Авторизованный |
| /my-applications | MyApplicationsPage | VOLUNTEER |
| /my-initiatives | MyInitiativesPage | ORGANIZER |
| /messages | MessagesPage | VOLUNTEER, ORGANIZER |
| /join/:token | JoinOrgPage | Все |
| /403 | ForbiddenPage | Все |
| * | NotFoundPage | Все |

## State management: Zustand

Один store собирается из 15 слайсов. Файлы: `store/index.ts`, `store/types.ts`, `store/_utils.ts` и слайсы ниже.

| Слайс | Описание |
|-------|----------|
| authSlice | Текущий пользователь, login/register/logout, сброс пароля, locale, ошибки |
| opportunitiesSlice | Список возможностей, одна возможность, создание/обновление |
| applicationsSlice | Заявки: список, отклик, отмена, смена статуса |
| conversationsSlice | Диалоги и сообщения, мета и назначения для org |
| chatSlice | Состояние чата (выбранный диалог, WebSocket) |
| orgWorkspaceSlice | Организации: участники, инвайты, назначения диалогов, быстрые ответы, верификация |
| reviewsSlice | Отзывы, создание, sentiment по возможности |
| recommendationsSlice | Рекомендации для волонтёра (вызов ML) |
| moderationSlice | Жалобы: список, создание, смена статуса, назначение |
| adminSlice | Пользователи, роли, статусы, настройки платформы, видимость возможностей, аудит, аналитика |
| hoursSlice | Учёт часов (записи, статусы), сертификаты, генерация |
| notificationsSlice | Уведомления, прочитано, счётчик новых |
| analyticsSlice | A/B сравнение, трекинг событий, продуктовая аналитика |
| types.ts | Тип `AppState` и общие типы для store |
| _utils.ts | Вспомогательные функции для слайсов |
| index.ts | `create<AppState>()` и объединение всех слайсов |

## API-слой

Клиент определён в `api/client.ts`. Режим задаётся переменной **VITE_API_MODE**:

- **mock** — методы возвращают данные из `api/mock.ts` (константы, без бэкенда). Удобно для разработки UI и тестов.
- **http** — запросы уходят на **VITE_API_BASE_URL** (обычно `http://localhost:3001`). Используются REST-эндпоинты; при необходимости часть вызовов ещё идёт через legacy RPC (`POST /api/<methodName>`).

При сборке фронта подставляются переменные `VITE_*`; в рантайме доступны через `import.meta.env.VITE_API_MODE`, `import.meta.env.VITE_API_BASE_URL`.

## Ключевые страницы (кратко)

| Маршрут | Компонент | Назначение |
|---------|-----------|------------|
| / | LandingPage | Лендинг, CTA (вход, регистрация, каталог) |
| /opportunities | OpportunitiesPage | Каталог: фильтры, список, пагинация |
| /opportunities/:id | OpportunityDetailsPage | Карточка возможности, отзывы, sentiment, отклик |
| /opportunities/:id/apply | ApplyPage | Форма отклика (one-click или расширенная) |
| /app, /org | Dashboard | Дашборд волонтёра/организатора |
| /messages | MessagesPage | Список диалогов, чат, WebSocket |
| /org/inbox | OrgInboxPage | Inbox организатора: диалоги, назначение, мета |
| /recommendations | RecommendationsPage | Рекомендации с причинами и sentiment |
| /hours | HoursCertificatesPage | Учёт часов и сертификаты |
| /admin/* | AdminLayout + AdminPages | Админка: пользователи, модерация, настройки, аудит, экспорт |

## Структура бандла (chunks)

В `vite.config.ts` заданы `manualChunks`:

| Chunk | Содержимое |
|-------|------------|
| vendor-react | react, react-dom, react-router-dom |
| vendor-ui | framer-motion, lucide-react |
| vendor-map | maplibre-gl, supercluster |
| vendor-i18n | i18next, react-i18next |
| vendor-zustand | zustand |
| charts | recharts |

Остальной код приложения попадает в основной бандл и при необходимости в динамические чанки при lazy-загрузке маршрутов.

## Локализация (i18n)

- Переводы: **locales/ru.json**, **locales/en.json** (вложенные ключи: common, nav, auth, errors, opportunities и т.д.). Использование: `useTranslation()`, `t('common.save')`, `t('errors.unauthorized')`.
- Определение языка: i18next-browser-languagedetector; смена и сохранение — через store (authSlice.locale) и/или PATCH /users/me.
- Подробности структуры и ключей — в [I18N.md](I18N.md).

## Ошибки API (ApiErrorCode)

Ответы API приходят в формате `{ message, code, statusCode }`. На фронте в **api/errors.ts** определены тип **ApiErrorCode** и класс **ApiError** (message, code, status?, details?). Коды: **VALIDATION** (ошибки валидации), **NOT_FOUND**, **UNAUTHORIZED**, **FORBIDDEN**, **CONFLICT**, **NETWORK**, **UNKNOWN**. При отображении ошибки можно брать текст по коду из раздела `errors` в локалях (например `t('errors.unauthorized')`) или показывать message с бэкенда. Функция **asApiError(err)** приводит произвольную ошибку к ApiError.

## Компоненты (полный список)

Полный перечень страниц и UI-компонентов (включая map/, reviews/, admin/) — в [COMPONENTS.md](COMPONENTS.md).

## SEO

- Для публичных страниц используются meta-теги через **react-helmet-async** (title, description, Open Graph при необходимости).
- **HashRouter** не даёт нормальных URL без `#`; для полноценного SEO и соцсетей желателен переход на BrowserRouter и настройка сервера (отдача index.html на все SPA-маршруты). Подробности — в [SEO-MIGRATION.md](SEO-MIGRATION.md).
