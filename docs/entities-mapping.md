# Сущности Volunex: твой список vs модель в коде

Сопоставление твоего описания сущностей с тем, что реально в `types.ts` и по коду.

---

## 1. Пользователи (Users)

| Ты написал | В коде |
|------------|--------|
| volunteer / organizer / admin / moderator | `UserRole`: VOLUNTEER, ORGANIZER, ADMIN, MODERATOR (+ GUEST) |
| id, email, role, profile, локализация | `User`: id, email, role, name, avatar, skills, bio, city, phone, telegram, locale, **status** (ACTIVE/SUSPENDED/DELETED), settings (notifications, profile.isPublic, onboarding, **matching**: categories, radiusKm, remoteOk) |
| Связи: организации, миссии, отклики | Организации — через **OrgMember** (userId + organizationId). Миссии (opportunities) и отклики — через **Application** (volunteerId / organizerId на Opportunity). |

**Итог:** совпадает. В коде явно есть ещё `UserStatus` и `settings.matching` под будущий ML.

---

## 2. Организации (org workspace)

| Ты написал | В коде |
|------------|--------|
| id, название, тип, адрес, контакты | **Отдельной сущности Organization нет.** Есть `organizationId` (string) в OrgMember, OrgInvite, OrgConversationAssignment, OrgConversationMeta, OrgVerificationRequest; на **Opportunity** — поле `organization: string` (название). Модели с полями «тип, адрес, контакты» в типах нет. |
| Команды: owner, manager, recruiter, content, viewer | **OrgMemberRole**: OWNER, MANAGER, RECRUITER, CONTENT, VIEWER. **OrgMember**: organizationId, userId, role, addedAt, invitedByUserId. |
| Inbox, SLA, задачи | **OrgConversationAssignment**: conversationId, assignedToUserId, slaDueAt, priority (LOW/NORMAL/HIGH). **OrgConversationMeta**: state (OPEN, WAITING_VOLUNTEER, NEEDS_REVIEW, DONE), internalNote. **OrgQuickReply** — шаблоны ответов. |

**Итог:** команда, inbox, SLA, приоритеты, шаблоны — всё есть. Не хватает **явной сущности Organization** (id, название, тип, адрес, контакты): сейчас организация — по сути id + строка названия в разных местах. Для бекенда и нормальной схемы БД лучше ввести отдельную модель Organization.

---

## 3. Миссии / Opportunities

| Ты написал | В коде |
|------------|--------|
| Миссии / Opportunities | В коде везде **Opportunity** (не «Mission»). |
| id, title, description, дата, длительность | **Opportunity**: id, title, description, date, **type** (EVENT, REMOTE, LONG_TERM), location, geo (lat/lng), organizerId, organization (string), spotsTotal, spotsFilled, category, tags, imageUrl, createdAt, updatedAt, isArchived, isClosed, isHidden (+ причины и даты). Явного поля «длительность» нет (можно вынести в description или добавить поле). |
| Связаны с организацией | organizerId + organization (string). Связь с «организацией» по id только косвенная (через организацию организатора). |
| Список волонтёров, отклики, статусы | Через **Application**: opportunityId, volunteerId, status (PENDING, APPROVED, REJECTED, COMPLETED), method (ONE_CLICK, FORM), form. |

**Итог:** совпадает; в коде используется имя **Opportunity**, не «Mission». Длительность можно добавить полем при необходимости.

---

## 4. Отклики / Application

| Ты написал | В коде |
|------------|--------|
| volunteer_id, mission_id, статус, timestamp | **Application**: volunteerId, opportunityId, status, appliedDate, createdAt, method, form (payload + attachments). |
| Хранение истории взаимодействий | История переписок — в **Conversation** и **Message**, а не в самой Application. По заявке одна Conversation (applicationId). Логи смены статусов можно хранить в AuditEvent или аналоге. |

**Итог:** совпадает. «История взаимодействий» в коде — это чат по заявке + при желании аудит.

---

## 5. Часы и сертификаты

| Ты написал | В коде |
|------------|--------|
| volunteer_id, mission_id, часы, подтверждение | **HourEntry**: volunteerId, opportunityId, opportunityTitle, organizerId, date, hours, note, **status** (PENDING, VERIFIED, REJECTED), reviewerNote, attachments, createdAt, updatedAt. |
| certificate_id, issued_at, подпись/верификация | **Certificate**: id, volunteerId, issuedAt, periodLabel, hoursTotal. Поля «подпись» или «верификация» (например, ссылка на подпись или флаг) в типах **нет** — при необходимости можно добавить. |

**Итог:** часы и подтверждение есть. В сертификате пока нет явной подписи/верификации.

---

## 6. Чат / Messaging

| Ты написал | В коде |
|------------|--------|
| user_from, user_to / org, текст, attachments, timestamp, прочтение | **Conversation**: привязана к **одной заявке** (applicationId). Поля: volunteerId, organizerId, opportunityId, opportunityTitle, applicationStatus, **messages[]**, **unread**. **Message**: senderId, text, timestamp, isSystem, attachments. Чат не «произвольный user↔user», а «волонтёр ↔ организатор по конкретной заявке». |

**Итог:** модель совпадает по смыслу; в коде она **жёстко завязана на заявку** (один чат = одна Application). Для org inbox это как раз то, что нужно; отдельного «свободного» чата нет.

---

## 7. Отзывы / рейтинги (планируется)

| Ты написал | В коде |
|------------|--------|
| От волонтёра о миссии/организации; от организации о волонтёре; баллы, текст, дата | **Review**: authorId, targetId, **targetType** (USER | ORGANIZATION), opportunityId, rating (1..5), text, createdAt. Типы уже есть; UI/флоу «после завершения» в STRATEGY помечены как планируемые. |

**Итог:** сущность и структура в коде уже есть, остаётся доработка сценариев и модерации.

---

## 8. AI Embeddings / Recommendations (будет после LLM и ML)

| Ты написал | В коде |
|------------|--------|
| volunteer_embedding, mission_embedding, pgvector, similarity, рекомендации | В `types.ts` и API **ничего нет**. В **User.settings.matching** есть categories, radiusKm, remoteOk — это будущие фичи для матчинга. В `utils/matching.ts` — мок скоринга и reasonKey. |

**Итог:** под хранение векторов и рекомендации модель пока не заложена; добавится на этапе ML (отдельные таблицы/поля + pgvector).

---

## Сводная таблица

| Сущность | В коде | Расхождение |
|----------|--------|-------------|
| Пользователи | ✅ User, UserRole, UserStatus, settings | — |
| Организации (как workspace) | ✅ OrgMember, OrgInvite, inbox, SLA, quick replies | Нет **отдельной модели Organization** (id, название, тип, адрес, контакты). |
| Миссии | ✅ Opportunity | В коде имя **Opportunity**, не «Mission». Длительность — не отдельное поле. |
| Отклики | ✅ Application | — |
| Часы и сертификаты | ✅ HourEntry, Certificate | В Certificate нет полей подпись/верификация. |
| Чат | ✅ Conversation, Message | Привязка к одной заявке (applicationId); «user_to/org» = организатор заявки. |
| Отзывы | ✅ Review | Уже в типах. |
| Embeddings / рекомендации | ❌ | Только settings.matching и мок в utils; векторов нет. |

---

## Рекомендации

1. **Ввести сущность Organization** в типах и в БД: id, name, type?, address?, contactEmail?, contactPhone?, и при необходимости привязать к ней Opportunity (organizationId вместо/вместе с organizerId и строки organization). Тогда команда, inbox и верификация будут ссылаться на одну и ту же сущность.
2. **Opportunity vs Mission:** либо везде в продукте и доке договориться об одном термине (например, «возможность» / Opportunity), либо завести алиас «Mission» только в UI/локалях.
3. **Certificate:** при необходимости добавить поля вроде `signedAt`, `verifiedByUserId` или `verificationToken` под подпись/верификацию.
4. **Embeddings:** на этапе ML добавить таблицы/поля под векторные представления (например, volunteer_embedding, opportunity_embedding) и использовать pgvector для поиска; контракт рекомендаций уже намечен в моке (score + reasonKey).

Так твой список сущностей и реальная модель в коде будут совпадать с минимальными доработками.
