# Бейджи и уведомления

Документ описывает, как устроены достижения (бейджи) и уведомления: когда создаются, типы, API и доставка в real-time.

## Бейджи (достижения)

### Модели

- **Badge** — шаблон достижения: id, name, description, emoji, color, category. Заполняется в seed/миграциях.
- **UserBadge** — связь пользователь–бейдж: userId, badgeId, earnedAt, seenAt. Один пользователь может получить бейдж один раз (unique по паре userId, badgeId).

### API (REST)

| Метод | Путь | Описание |
|-------|------|----------|
| GET | /badges/my | Бейджи текущего пользователя: список всех шаблонов с флагами earned, earnedAt, isNew. |
| GET | /badges/user/:userId | Бейджи другого пользователя (для публичного профиля). |
| POST | /badges/mark-seen | Отметить все свои бейджи как просмотренные (seenAt). |
| GET | /badges/new-count | Количество непросмотренных бейджей (для счётчика в Navbar). |

### Когда начисляются бейджи

Логика в **BadgeEvaluatorService** (backend/src/modules/badges/badge-evaluator.service.ts). Метод **evaluateAndAward(userId)** вызывается:

- После генерации сертификата (CertificatesService) — для волонтёра.
- После обновления профиля (UsersService.updateMe) — для обновления «профиль заполнен».

Правила начисления (примеры): first_application (≥1 заявка), first_approved (≥1 одобренная/завершённая), profile_complete (город, bio, навыки), first_hour (≥1 запись часов), applications_5/10/25, hours_10/50/100, categories_3/5, cities_2, certificate_1/5, approved_rate_80 и др. Конкретные id бейджей и пороги заданы в BadgeEvaluatorService.

---

## Уведомления

### Модель

**Notification:** id, userId, type (enum NotificationType), title, body?, link?, read, createdAt.

### Типы (NotificationType)

APPLICATION_STATUS_CHANGED, NEW_APPLICATION, NEW_MESSAGE, OPPORTUNITY_UPDATE, NEW_MODERATION_REPORT, SYSTEM. В текущей реализации активно используется **NEW_APPLICATION**.

### API (REST)

| Метод | Путь | Описание |
|-------|------|----------|
| GET | /notifications | Список уведомлений пользователя (limit?, cursor?); ответ { items, nextCursor }. |
| PATCH | /notifications/:id/read | Отметить одно как прочитанное. |
| PATCH | /notifications/read-all | Отметить все как прочитанные. |

### Когда создаются уведомления

- **NEW_APPLICATION:** при создании заявки (Application). NotificationsService подписан на событие EventBus `application.created` (payload: organizerId, opportunityId, opportunityTitle). Создаётся уведомление организатору с заголовком вида «Новый отклик на «…»» и ссылкой на `/org/opportunities/:opportunityId/applicants`.

Остальные типы (APPLICATION_STATUS_CHANGED при смене статуса заявки, NEW_MESSAGE при новом сообщении в чате и т.д.) могут быть добавлены в соответствующих сервисах вызовом NotificationsService.create({ userId, type, title, body?, link? }).

### Доставка в real-time

При создании уведомления публикуется событие `notification.created` в EventBus; NotificationsGateway эмитит в WebSocket-комнату `user:<userId>` событие **notification:new** с payload уведомления. Подробности — в [WEBSOCKET.md](WEBSOCKET.md).

На фронте: счётчик новых и список — в store (notificationsSlice), колокольчик и выпадающий список — в NotificationCenter (components/ui/NotificationCenter.tsx).
