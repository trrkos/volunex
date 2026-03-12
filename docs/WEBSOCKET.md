# WebSocket: чат и уведомления

Документ описывает два WebSocket-пространства имён (Socket.IO): чат и уведомления — подключение, комнаты, события и форматы данных.

## Общее

- **Библиотека:** Socket.IO (IoAdapter в backend).
- **Аутентификация:** JWT access token в query или в handshake (auth.token). Сервер проверяет токен и привязывает сокет к userId; при невалидном токене или неактивном пользователе соединение разрывается.
- **Масштабирование:** при наличии Redis используется Redis Adapter — события доставляются во все инстансы backend, подписанные на комнату.

## Чат (namespace /chat)

**Назначение:** доставка новых сообщений в реальном времени и индикация «печатает» без опроса REST.

**Файлы:** `backend/src/modules/chat/chat.gateway.ts`, фронт — сокет-клиент в контексте чата (например в Messages.tsx или отдельном хуке).

### Подключение

- **URL:** тот же хост/порт, что и HTTP API; namespace `/chat` (например `ws://localhost:3001/chat`).
- **Токен:** `handshake.auth.token` или `handshake.query.token` = JWT access token.
- После проверки JWT в `client.data.userId` сохраняется id пользователя; при статусе пользователя не ACTIVE соединение разрывается.

### Комнаты

- **Имя комнаты:** `conversation:<conversationId>`.
- Участники диалога (волонтёр и организатор) делают join при открытии чата; сервер проверяет, что userId — участник этого conversation, и только тогда добавляет сокет в комнату.

### События (клиент → сервер)

| Событие | Payload | Описание |
|---------|---------|----------|
| join | conversationId (string) | Подписка на комнату диалога. Сервер проверяет права и добавляет сокет в комнату `conversation:<id>`. |
| typing | conversationId (string) | Пользователь печатает. Сервер ретранслирует в комнату (см. ниже). |

### События (сервер → клиент)

| Событие | Payload | Описание |
|---------|---------|----------|
| message:new | MessageNewPayload | Новое сообщение в диалоге. Payload: { id, senderId, text, timestamp, isSystem? }. Отправляется в комнату после сохранения сообщения через REST (POST /conversations/:id/messages); backend публикует в EventBus `chat.message.created`, ChatGateway подписан и эмитит в комнату. |
| typing | { userId, conversationId } | Кто-то в диалоге печатает. Ретрансляция от другого участника (событие typing от клиента). |

### Цепочка создания сообщения

1. Клиент: POST /conversations/:id/messages (REST) с text, attachments?.
2. MessagesService сохраняет Message, публикует в EventBus событие `chat.message.created` с { conversationId, message: { id, senderId, text, timestamp, isSystem? } }.
3. ChatGateway подписан на `chat.message.created` и эмитит в комнату `conversation:<conversationId>` событие `message:new` с payload сообщения.
4. Клиент в Messages.tsx подписан на `message:new` и добавляет сообщение в список.

## Уведомления (namespace /notifications)

**Назначение:** доставка новых уведомлений пользователю в real-time (колокольчик, список).

**Файлы:** `backend/src/modules/notifications/notifications.gateway.ts`, `notifications.service.ts`.

### Подключение

- **URL:** namespace `/notifications`.
- **Токен:** так же, JWT в auth или query. После проверки сокет подписывается на комнату пользователя.

### Комнаты

- **Имя комнаты:** `user:<userId>` — один пользователь = одна комната.

### События (сервер → клиент)

| Событие | Payload | Описание |
|---------|---------|----------|
| notification:new | NotificationResponse | Новое уведомление. Payload: { id, userId, type, title, body?, link?, read, createdAt }. При создании уведомления (NotificationsService.create) публикуется событие `notification.created` в EventBus; NotificationsGateway подписан и эмитит в комнату `user:<userId>` событие `notification:new`. |

### Когда создаются уведомления

- **NEW_APPLICATION:** при создании заявки (Application) — подписка на событие `application.created` в NotificationsService; создаётся уведомление организатору с ссылкой на список заявок по возможности. Другие типы (APPLICATION_STATUS_CHANGED, NEW_MESSAGE, OPPORTUNITY_UPDATE, NEW_MODERATION_REPORT, SYSTEM) могут создаваться в соответствующих сервисах при реализации.

Подробнее про создание и типы уведомлений — в [BADGES-NOTIFICATIONS.md](BADGES-NOTIFICATIONS.md).
