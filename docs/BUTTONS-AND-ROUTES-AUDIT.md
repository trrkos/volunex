# Аудит кнопок и навигации по ролям

Проверка: все ли кнопки и ссылки работают логично для каждой роли на каждой странице.

---

## Итог: критичных ошибок не найдено

Маршруты защищены корректно (ProtectedRoute / RoleRoute). Кнопки и ссылки на проверенных страницах ведут куда нужно и вызывают нужные действия. Ниже — что проверено и одно опциональное улучшение.

---

## 1. Маршруты и роли

- **Гость:** /, /opportunities, /opportunities/:id, /map, /profile/:id, /login, /signup, /forgot-password, /reset-password, /join/:token. Заход на защищённые пути → редирект на /login (или /403 при неверной роли после входа).
- **Волонтёр:** /app, /app/completed, /app/leaderboard, /opportunities/:id/apply, /my-applications, /hours, /recommendations, /achievements, /messages, /settings, /me, /my-reports, /onboarding. Редирект с /my-projects → /my-applications.
- **Организатор:** /org, /org/flow, /org/opportunities/:id/applicants, /org/opportunities/:id/edit, /org/team, /org/inbox, /org/verification, /org/stats, /create-event, /my-initiatives, /messages, /recommendations, /settings, /me, /my-reports. Редирект с /my-projects → /my-initiatives.
- **Модератор:** /moderation, /moderation/stats, /moderation/my-actions; /moderator → редирект на /moderation. Общие: /recommendations, /settings, /me.
- **Админ:** /admin/* (overview, users, moderation, moderation-settings, org-verification, settings, audit, analytics, ab-test, export). Плюс доступ к /moderation. Редирект с /my-projects → /admin.

Роль без доступа к странице → редирект на /403 (fallback RoleRoute). Неавторизованный пользователь → /login.

---

## 2. Проверенные страницы и кнопки

| Страница | Что проверено | Статус |
|----------|----------------|--------|
| **Landing** | CTA «Каталог» → /opportunities; навбар: Вход, Регистрация, Каталог, Карта | OK |
| **Auth** | Логин/регистрация/сброс пароля — form onSubmit, ссылки на forgot-password, signup, login, terms, privacy; быстрый вход (admin/volunteer/organizer) | OK |
| **OpportunityDetails** | «Назад» → navigate(-1); «К организатору» → /profile/:organizerId; «Пожаловаться» → setReportOpen; при уже отклике — «В мои заявки» → /my-applications; one-click отклик → applyToOpportunity + toast; «Открыть форму» → Link /opportunities/:id/apply (гость уходит на /login) | OK |
| **Apply** | «Назад», «В мои проекты», «К возможности»; отправка заявки → успех → navigate(/my-applications) | OK |
| **CreateEvent** | «Вернуться в дэшборд» → /org; «Назад», «Черновик», «Опубликовать» → handleSaveDraft / handlePublish, при успехе → /my-initiatives | OK |
| **Dashboard (волонтёр)** | Профиль → /settings, «Найти задачу» → /opportunities; карточки «Завершённые», «Рейтинг», «Рекомендации» → Link /app/completed, /app/leaderboard, /recommendations | OK |
| **Dashboard (организатор)** | Ссылки на заявки, команду, inbox, верификацию, статистику, создание инициативы | OK |
| **MyProjects** | Редирект по роли (getMyAreaPath); у волонтёра — карточки заявок, «Сертификат», «Отменить», «Написать», «Подробнее», отзыв | OK |
| **ManageApplicants** | «Назад» → /org или -1; табы; «Профиль», «В диалог»; «Отклонить» / «Одобрить» → setApplicationStatus | OK |
| **OrgInbox** | «В дэшборд» → /org; «В сообщения» → /messages (state conversationId); действия по диалогу, «Подгрузить ещё» | OK |
| **Moderation** | Табы, фильтры, экспорт, «Назначить», «В работу», «Решить»/«Отклонить» → setModerationStatus, assignModerationReport | OK |
| **AdminLayout** | Все пункты сайдбара → /admin, /admin/users, /admin/moderation, … | OK |
| **Navbar** | Логотип → homePath; для гостя — Каталог, Карта, Вход, Регистрация; для волонтёра/орга — «Моя зона», Сообщения, выпадающее меню (дашборд, заявки/инициативы, рекомендации, часы, достижения, модерация и т.д.), профиль, настройки, выход | OK |
| **Forbidden** | «На главную» → /, «В каталог» → /opportunities | OK |
| **NotFound** | «На главную» → /, «В каталог» → /opportunities | OK |
| **Suspended** | «Выйти» → logout + navigate(/); «На главную» → / | OK |

---

## 3. Рекомендация (опционально)

**OpportunityDetails — one-click отклик:** после успешного `applyToOpportunity` сейчас показывается только toast, пользователь остаётся на странице. Для удобства можно после успеха делать `navigate('/my-applications')`, чтобы сразу открывался список заявок. Текущее поведение тоже допустимо.

---

## 4. Как перепроверить вручную

1. **Гость:** зайти на /, нажать «Каталог», «Вход», «Регистрация»; открыть карточку возможности, нажать «Откликнуться в один клик» (должен уйти на /login) и «Открыть форму» (тоже /login).
2. **Волонтёр:** отклик one-click и по форме; после отклика — «В мои заявки»; из дашборда — Завершённые, Рейтинг, Рекомендации, Часы, Достижения.
3. **Организатор:** создание/редактирование возможности, заявки по возможности (одобрить/отклонить), inbox, команда, верификация, статистика.
4. **Модератор:** очередь жалоб, назначение, смена статуса (в работу / решить / отклонить).
5. **Админ:** все пункты сайдбара админки; переход в модерацию и обратно.

Если что-то ведёт не туда или кнопка «ничего не делает» — проверьте консоль браузера и сеть (вызовы API).
