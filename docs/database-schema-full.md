# Volunex — полная схема БД (PostgreSQL)

Документ для консультаций (ChatGPT, разработка). Соответствует сущностям из `types.ts` и фронта; добавлена явная таблица **organizations** (в коде раньше была только ссылка по id).

---

## 1. ENUM-ы (типы в БД)

```sql
-- Роли пользователя на платформе
CREATE TYPE user_role AS ENUM ('GUEST', 'VOLUNTEER', 'ORGANIZER', 'ADMIN', 'MODERATOR');

-- Статус аккаунта
CREATE TYPE user_status AS ENUM ('ACTIVE', 'SUSPENDED', 'DELETED');

-- Роль в организации (workspace)
CREATE TYPE org_member_role AS ENUM ('OWNER', 'MANAGER', 'RECRUITER', 'CONTENT', 'VIEWER');

-- Статус приглашения в организацию
CREATE TYPE org_invite_status AS ENUM ('PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED');

-- Приоритет диалога в org inbox
CREATE TYPE org_conversation_priority AS ENUM ('LOW', 'NORMAL', 'HIGH');

-- Состояние диалога в org inbox
CREATE TYPE org_conversation_state AS ENUM ('OPEN', 'WAITING_VOLUNTEER', 'NEEDS_REVIEW', 'DONE');

-- Тип возможности (мероприятия)
CREATE TYPE opportunity_type AS ENUM ('Event', 'Remote', 'Long-term');

-- Статус заявки
CREATE TYPE application_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'COMPLETED');

-- Способ отклика
CREATE TYPE application_method AS ENUM ('ONE_CLICK', 'FORM');

-- Цель отзыва (кого оценивают)
CREATE TYPE review_target_type AS ENUM ('USER', 'ORGANIZATION');

-- Статус верификации организации
CREATE TYPE org_verification_status AS ENUM ('NOT_SUBMITTED', 'IN_REVIEW', 'APPROVED', 'REJECTED');

-- Тип объекта модерации
CREATE TYPE moderation_target_type AS ENUM ('USER', 'OPPORTUNITY', 'MESSAGE');

-- Статус жалобы
CREATE TYPE moderation_report_status AS ENUM ('OPEN', 'IN_REVIEW', 'RESOLVED', 'REJECTED');

-- Статус записи часов
CREATE TYPE hour_entry_status AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- Тип уведомления
CREATE TYPE notification_type AS ENUM (
  'APPLICATION_STATUS_CHANGED', 'NEW_MESSAGE', 'OPPORTUNITY_UPDATE',
  'NEW_MODERATION_REPORT', 'SYSTEM'
);

-- Тип вложения
CREATE TYPE attachment_kind AS ENUM ('image', 'file');
```

---

## 2. Таблицы (полный список)

### users

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | CUID или UUID |
| email | VARCHAR(255) | UNIQUE, NOT NULL | |
| name | VARCHAR(255) | NOT NULL | |
| role | user_role | NOT NULL | VOLUNTEER, ORGANIZER, ADMIN, MODERATOR (GUEST только до входа) |
| status | user_status | NOT NULL, DEFAULT 'ACTIVE' | ACTIVE, SUSPENDED, DELETED |
| avatar | VARCHAR(1024) | | URL аватара |
| skills | TEXT[] | DEFAULT '{}' | Массив навыков |
| locale | VARCHAR(10) | | ru, en |
| impact_hours | INTEGER | DEFAULT 0 | Суммарные часы (можно считать из hour_entries) |
| bio | TEXT | | |
| city | VARCHAR(255) | | |
| phone | VARCHAR(50) | | |
| telegram | VARCHAR(100) | | |
| settings | JSONB | | notifications, profile.isPublic, onboarding, matching (categories, radiusKm, remoteOk) |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT now() | |
| updated_at | TIMESTAMPTZ | NOT NULL, DEFAULT now() | |

**Индексы:** email (уникальный), role, status.

---

### organizations

Явная сущность организации (в коде раньше только organizationId + строка названия).

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| name | VARCHAR(255) | NOT NULL | Название |
| type | VARCHAR(50) | | НКО, коммерческая, гос. и т.д. (опционально) |
| address | TEXT | | Юр. или физ. адрес |
| contact_email | VARCHAR(255) | | |
| contact_phone | VARCHAR(50) | | |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT now() | |
| updated_at | TIMESTAMPTZ | NOT NULL, DEFAULT now() | |

**Связь:** org_members.organization_id → organizations.id; opportunities.organization_id → organizations.id.

---

### org_members

Участники команды организации (workspace).

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| organization_id | VARCHAR(36) | NOT NULL, FK → organizations(id) | |
| user_id | VARCHAR(36) | NOT NULL, FK → users(id) | |
| role | org_member_role | NOT NULL | OWNER, MANAGER, RECRUITER, CONTENT, VIEWER |
| added_at | TIMESTAMPTZ | NOT NULL | |
| invited_by_user_id | VARCHAR(36) | FK → users(id) | |

**Уникальность:** (organization_id, user_id) — один пользователь в одной организации один раз.  
**Индексы:** organization_id, user_id.

---

### org_invites

Приглашения в организацию по email.

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| organization_id | VARCHAR(36) | NOT NULL, FK → organizations(id) | |
| email | VARCHAR(255) | NOT NULL | |
| role | org_member_role | NOT NULL | |
| token | VARCHAR(64) | NOT NULL, UNIQUE | Для ссылки /join/:token |
| status | org_invite_status | NOT NULL | PENDING, ACCEPTED, REVOKED, EXPIRED |
| created_at | TIMESTAMPTZ | NOT NULL | |
| created_by_user_id | VARCHAR(36) | NOT NULL, FK → users(id) | |
| accepted_at | TIMESTAMPTZ | | |
| accepted_by_user_id | VARCHAR(36) | FK → users(id) | |
| revoked_at | TIMESTAMPTZ | | |

**Индексы:** token, (organization_id, email), status.

---

### opportunities

Миссии / возможности (каталог).

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| title | VARCHAR(500) | NOT NULL | |
| organizer_id | VARCHAR(36) | NOT NULL, FK → users(id) | Пользователь-создатель (часто owner организации) |
| organization_id | VARCHAR(36) | NOT NULL, FK → organizations(id) | Организация (явная связь) |
| organization_name | VARCHAR(255) | | Денормализация для отображения (или брать из organizations.name) |
| location | VARCHAR(500) | | Текст локации |
| geo_lat | DECIMAL(10,7) | | Широта (опционально) |
| geo_lng | DECIMAL(10,7) | | Долгота |
| date | DATE или VARCHAR(20) | NOT NULL | Дата мероприятия |
| type | opportunity_type | NOT NULL | Event, Remote, Long-term |
| description | TEXT | NOT NULL | |
| image_url | VARCHAR(1024) | | |
| category | VARCHAR(100) | NOT NULL | |
| spots_total | INTEGER | NOT NULL | |
| spots_filled | INTEGER | NOT NULL, DEFAULT 0 | |
| tags | TEXT[] | DEFAULT '{}' | |
| created_at | TIMESTAMPTZ | DEFAULT now() | |
| updated_at | TIMESTAMPTZ | DEFAULT now() | |
| is_archived | BOOLEAN | DEFAULT false | |
| archived_at | TIMESTAMPTZ | | |
| is_closed | BOOLEAN | DEFAULT false | Закрыт набор |
| closed_at | TIMESTAMPTZ | | |
| is_hidden | BOOLEAN | DEFAULT false | Скрыто модерацией |
| hidden_reason | TEXT | | |
| hidden_at | TIMESTAMPTZ | | |

**Индексы:** organizer_id, organization_id, category, date, is_hidden, is_closed, is_archived. Для поиска: GIN по tags, при необходимости full-text по title/description.

---

### applications

Отклики волонтёров на возможности.

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| opportunity_id | VARCHAR(36) | NOT NULL, FK → opportunities(id) | |
| volunteer_id | VARCHAR(36) | NOT NULL, FK → users(id) | |
| status | application_status | NOT NULL | PENDING, APPROVED, REJECTED, COMPLETED |
| applied_date | DATE или TIMESTAMPTZ | NOT NULL | |
| method | application_method | | ONE_CLICK, FORM |
| form_payload | JSONB | | phone, telegram, motivation, availability, experience, attachments refs |
| created_at | TIMESTAMPTZ | DEFAULT now() | |

**Уникальность:** (opportunity_id, volunteer_id) — один отклик на пару.  
**Индексы:** opportunity_id, volunteer_id, status.

---

### conversations

Один чат на одну заявку (volunteer ↔ organizer).

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| application_id | VARCHAR(36) | NOT NULL, UNIQUE, FK → applications(id) | Один чат на заявку |
| volunteer_id | VARCHAR(36) | NOT NULL, FK → users(id) | |
| organizer_id | VARCHAR(36) | NOT NULL, FK → users(id) | Представитель организации (например owner) |
| opportunity_id | VARCHAR(36) | NOT NULL, FK → opportunities(id) | Контекст |
| created_at | TIMESTAMPTZ | DEFAULT now() | |
| updated_at | TIMESTAMPTZ | DEFAULT now() | |

Поля volunteerName, organizerName, opportunityTitle, applicationStatus — денормализация для списков; можно хранить в БД или подставлять при выборке из users/opportunities/applications.

---

### conversation_reads

Кто когда прочитал (для unread).

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| conversation_id | VARCHAR(36) | PK, FK → conversations(id) | |
| user_id | VARCHAR(36) | PK, FK → users(id) | |
| read_at | TIMESTAMPTZ | NOT NULL | Последнее время прочтения |

**PK:** (conversation_id, user_id). Unread = последнее сообщение.created_at > read_at.

---

### messages

Сообщения в чате.

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| conversation_id | VARCHAR(36) | NOT NULL, FK → conversations(id) | |
| sender_id | VARCHAR(36) | NOT NULL, FK → users(id) | |
| text | TEXT | NOT NULL | |
| is_system | BOOLEAN | DEFAULT false | Системное (смена статуса заявки и т.п.) |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT now() | |

**Индексы:** conversation_id, created_at.

---

### attachments

Вложения (полиморфная связь: сообщение, заявка, верификация, часы).

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| entity_type | VARCHAR(32) | NOT NULL | message, application_form, org_verification, hour_entry |
| entity_id | VARCHAR(36) | NOT NULL | id сообщения / заявки / заявки на верификацию / hour_entry |
| kind | attachment_kind | NOT NULL | image, file |
| name | VARCHAR(255) | NOT NULL | |
| mime_type | VARCHAR(100) | NOT NULL | |
| size | INTEGER | NOT NULL | Байты |
| url | VARCHAR(1024) | NOT NULL | CDN/S3 URL |
| created_at | TIMESTAMPTZ | DEFAULT now() | |

**Индексы:** (entity_type, entity_id).

---

### org_conversation_assignments

Назначение ответственного и SLA по диалогу (org inbox).

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| organization_id | VARCHAR(36) | NOT NULL, FK → organizations(id) | |
| conversation_id | VARCHAR(36) | NOT NULL, UNIQUE, FK → conversations(id) | Один диалог — одно назначение |
| assigned_to_user_id | VARCHAR(36) | FK → users(id) | Кто ведёт (NULL = не назначен) |
| assigned_by_user_id | VARCHAR(36) | NOT NULL, FK → users(id) | |
| assigned_at | TIMESTAMPTZ | NOT NULL | |
| sla_due_at | TIMESTAMPTZ | | Дедлайн по SLA |
| priority | org_conversation_priority | | LOW, NORMAL, HIGH |

**Индексы:** organization_id, assigned_to_user_id.

---

### org_conversation_meta

Состояние и заметки по диалогу (org inbox).

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| organization_id | VARCHAR(36) | NOT NULL, FK → organizations(id) | |
| conversation_id | VARCHAR(36) | NOT NULL, UNIQUE, FK → conversations(id) | |
| state | org_conversation_state | NOT NULL | OPEN, WAITING_VOLUNTEER, NEEDS_REVIEW, DONE |
| internal_note | TEXT | | Внутренняя заметка организации |
| updated_at | TIMESTAMPTZ | NOT NULL | |
| updated_by_user_id | VARCHAR(36) | NOT NULL, FK → users(id) | |

---

### org_quick_replies

Шаблоны быстрых ответов организации.

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| organization_id | VARCHAR(36) | NOT NULL, FK → organizations(id) | |
| title | VARCHAR(255) | NOT NULL | |
| text | TEXT | NOT NULL | |
| created_by_user_id | VARCHAR(36) | NOT NULL, FK → users(id) | |
| created_at | TIMESTAMPTZ | NOT NULL | |

**Индексы:** organization_id.

---

### reviews

Отзывы и рейтинги (после завершения миссии).

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| author_id | VARCHAR(36) | NOT NULL, FK → users(id) | Кто оставил |
| target_id | VARCHAR(36) | NOT NULL | user_id или organization_id |
| target_type | review_target_type | NOT NULL | USER, ORGANIZATION |
| opportunity_id | VARCHAR(36) | NOT NULL, FK → opportunities(id) | В контексте какой миссии |
| rating | SMALLINT | NOT NULL, CHECK (rating >= 1 AND rating <= 5) | 1–5 |
| text | TEXT | | |
| created_at | TIMESTAMPTZ | NOT NULL | |

**Индексы:** target_id, target_type, opportunity_id, author_id.

---

### org_verification_requests

Заявки на верификацию организации.

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| org_user_id | VARCHAR(36) | NOT NULL, FK → users(id) | Кто подал (organizer) |
| organization_id | VARCHAR(36) | FK → organizations(id) | Опционально, если организация уже создана |
| org_name | VARCHAR(255) | NOT NULL | Название из заявки |
| website | VARCHAR(500) | | |
| inn | VARCHAR(50) | | |
| contact_name | VARCHAR(255) | NOT NULL | |
| contact_email | VARCHAR(255) | NOT NULL | |
| contact_phone | VARCHAR(50) | | |
| status | org_verification_status | NOT NULL | NOT_SUBMITTED, IN_REVIEW, APPROVED, REJECTED |
| submitted_at | TIMESTAMPTZ | | |
| updated_at | TIMESTAMPTZ | NOT NULL | |
| reviewer_note | TEXT | | |

Вложения — в attachments (entity_type = 'org_verification', entity_id = id заявки).

**Индексы:** org_user_id, status.

---

### moderation_reports

Жалобы (на пользователя, возможность, сообщение).

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| status | moderation_report_status | NOT NULL | OPEN, IN_REVIEW, RESOLVED, REJECTED |
| target_type | moderation_target_type | NOT NULL | USER, OPPORTUNITY, MESSAGE |
| target_id | VARCHAR(36) | NOT NULL | id пользователя / opportunity / message |
| target_label | VARCHAR(500) | | Краткое описание для списка |
| reason | VARCHAR(255) | NOT NULL | Причина из списка |
| details | TEXT | | |
| reporter_id | VARCHAR(36) | FK → users(id) | Кто пожаловался |
| assigned_to_user_id | VARCHAR(36) | FK → users(id) | Модератор |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |
| last_action_note | TEXT | | |

**Индексы:** status, target_type, assigned_to_user_id, created_at.

---

### moderation_report_history

История смен статусов и назначений по жалобе.

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| report_id | VARCHAR(36) | NOT NULL, FK → moderation_reports(id) | |
| actor_id | VARCHAR(36) | NOT NULL, FK → users(id) | |
| actor_name | VARCHAR(255) | | Денормализация |
| action | VARCHAR(32) | NOT NULL | OPEN, IN_REVIEW, RESOLVED, REJECTED, ASSIGNED |
| from_status | moderation_report_status | | |
| to_status | moderation_report_status | | |
| note | TEXT | | |
| created_at | TIMESTAMPTZ | NOT NULL | |

**Индексы:** report_id, created_at.

---

### hour_entries

Записи часов волонтёра по миссии.

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| volunteer_id | VARCHAR(36) | NOT NULL, FK → users(id) | |
| opportunity_id | VARCHAR(36) | NOT NULL, FK → opportunities(id) | |
| opportunity_title | VARCHAR(500) | | Денормализация |
| organizer_id | VARCHAR(36) | NOT NULL, FK → users(id) | Кто подтверждает |
| date | DATE | NOT NULL | День работ |
| hours | DECIMAL(5,2) | NOT NULL | |
| note | TEXT | | |
| status | hour_entry_status | NOT NULL | PENDING, VERIFIED, REJECTED |
| reviewer_note | TEXT | | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

Вложения — attachments (entity_type = 'hour_entry', entity_id = id).

**Индексы:** volunteer_id, opportunity_id, status, date.

---

### certificates

Сертификаты по сумме часов за период.

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| volunteer_id | VARCHAR(36) | NOT NULL, FK → users(id) | |
| issued_at | TIMESTAMPTZ | NOT NULL | |
| period_label | VARCHAR(100) | NOT NULL | Например "Январь 2026" |
| hours_total | DECIMAL(8,2) | NOT NULL | Сумма за период |
| signed_at | TIMESTAMPTZ | | Опционально: подпись |
| verified_by_user_id | VARCHAR(36) | FK → users(id) | Опционально: кто верифицировал |

**Индексы:** volunteer_id, issued_at.

---

### notifications

Уведомления пользователя.

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| user_id | VARCHAR(36) | NOT NULL, FK → users(id) | |
| type | notification_type | NOT NULL | |
| title | VARCHAR(500) | NOT NULL | |
| body | TEXT | | |
| link | VARCHAR(1024) | | Ссылка в приложение |
| read | BOOLEAN | NOT NULL, DEFAULT false | |
| created_at | TIMESTAMPTZ | NOT NULL | |

**Индексы:** user_id, read, created_at.

---

### audit_events

Журнал действий (админ, модерация, критические операции).

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| actor_id | VARCHAR(36) | NOT NULL, FK → users(id) | |
| actor_role | user_role | NOT NULL | |
| action | VARCHAR(100) | NOT NULL | |
| target_type | VARCHAR(50) | NOT NULL | USER, OPPORTUNITY, ORG_VERIFICATION, MODERATION_REPORT, ORG_INVITE, ORG_MEMBER, ... |
| target_id | VARCHAR(36) | NOT NULL | |
| details | JSONB | | |
| created_at | TIMESTAMPTZ | NOT NULL | |

**Индексы:** actor_id, target_type, target_id, created_at.

---

### product_events

События для аналитики и воронок (опционально).

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или UUID | PK | |
| name | VARCHAR(100) | NOT NULL | |
| actor_id | VARCHAR(36) | FK → users(id) | |
| actor_role | user_role | | |
| occurred_at | TIMESTAMPTZ | NOT NULL | |
| props | JSONB | | |

**Индексы:** name, occurred_at, actor_id.

---

### platform_settings

Настройки платформы (одна запись или ключ-значение).

| Колонка | Тип | Ограничения | Описание |
|---------|-----|-------------|----------|
| id | VARCHAR(36) или INTEGER | PK | Один ряд (id=1) или ключ |
| categories | TEXT[] | NOT NULL | Категории возможностей |
| max_files_per_upload | INTEGER | NOT NULL | |
| max_upload_size_bytes | INTEGER | NOT NULL | |
| allowed_mime_types | TEXT[] | NOT NULL | |
| moderation_settings | JSONB | | sla_hours, report_reasons, resolve_reasons, reject_reasons, note_templates, note_template_labels |
| updated_at | TIMESTAMPTZ | NOT NULL | |

---

## 3. Будущее: ML / рекомендации (pgvector)

Когда будете добавлять рекомендации и embeddings:

- **volunteer_embeddings:** (user_id, embedding vector( размерность ), updated_at).
- **opportunity_embeddings:** (opportunity_id, embedding vector( размерность ), updated_at).

Расширение: `CREATE EXTENSION IF NOT EXISTS vector;`  
Индекс: IVFFlat или HNSW по embedding для similarity search.

В этом документе таблицы под векторы не расписаны — добавляются на этапе ML.

---

## 4. Порядок создания (зависимости)

1. ENUM-ы  
2. users  
3. organizations  
4. org_members, org_invites  
5. opportunities  
6. applications  
7. conversations, conversation_reads, messages  
8. attachments  
9. org_conversation_assignments, org_conversation_meta, org_quick_replies  
10. reviews  
11. org_verification_requests  
12. moderation_reports, moderation_report_history  
13. hour_entries, certificates  
14. notifications  
15. audit_events, product_events  
16. platform_settings  

---

## 5. Краткий список таблиц (для копирования в чат)

- users  
- organizations  
- org_members  
- org_invites  
- opportunities  
- applications  
- conversations  
- conversation_reads  
- messages  
- attachments  
- org_conversation_assignments  
- org_conversation_meta  
- org_quick_replies  
- reviews  
- org_verification_requests  
- moderation_reports  
- moderation_report_history  
- hour_entries  
- certificates  
- notifications  
- audit_events  
- product_events  
- platform_settings  

Схема согласована с фронтом (types.ts) и готова к использованию в Prisma/миграциях и для консультаций с ChatGPT.
