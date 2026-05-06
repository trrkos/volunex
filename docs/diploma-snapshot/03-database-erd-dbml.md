# 03. Database Model And ERD

## Database Overview

Volunex uses PostgreSQL 16 with Prisma ORM and pgvector extension. Core data is stored in normalized relational tables, while ML embeddings are stored in vector columns:

- `users.profile_embedding Unsupported("vector(768)")?`
- `opportunities.embedding Unsupported("vector(768)")?`

Current local DB snapshot:

| Metric | Count |
|---|---:|
| users | 84 |
| organizations | 20 |
| opportunities | 184 |
| active opportunities | 169 |
| applications | 1200 |
| reviews | 360 |
| conversations | 56 |
| messages | 189 |
| moderation reports | 30 |
| hour entries | 95 |
| certificates | 6 |
| opportunities with embeddings | 0 |
| users with profile embeddings | 84 |

Important note: the local DB at snapshot time has user profile embeddings filled, but opportunity embeddings are not filled. The schema and backfill script support opportunity embeddings; this snapshot did not run backfill because it was a documentation/read-only pass.

## Enums

```text
UserRole
UserStatus
OrgMemberRole
OrgInviteStatus
OrgConversationPriority
OrgConversationState
OpportunityType
ApplicationStatus
ApplicationMethod
ReviewTargetType
OrgVerificationStatus
ModerationTargetType
ModerationReportStatus
HourEntryStatus
NotificationType
DNAType
CrisisStatus
CrisisSeverity
MissionStatus
TaskStatus
AttachmentKind
```

## Main Entities

| Entity | Назначение | Ключевые поля | Связи |
|---|---|---|---|
| User | Пользователь платформы | `id`, `email`, `name`, `role`, `status`, `skills`, `city`, `geoLat`, `geoLng`, `profileEmbedding` | applications, opportunities as organizer, conversations, reviews, hours, certificates, org memberships |
| Organization | Организация | `id`, `name`, `type`, `address`, `isVerified`, `avgRating`, `reviewCount` | members, invites, opportunities, verification requests, inbox metadata |
| OrgMember | Участник организации | `organizationId`, `userId`, `role` | organization, user |
| OrgInvite | Приглашение в организацию | `email`, `role`, `token`, `status` | organization, createdBy, acceptedBy |
| Opportunity | Волонтёрская возможность | `title`, `organizerId`, `organizationId`, `location`, `geoLat`, `geoLng`, `date`, `type`, `category`, `tags`, `embedding`, state flags | applications, conversations, reviews, hours, group applications |
| Application | Заявка волонтёра | `opportunityId`, `volunteerId`, `status`, `appliedDate`, `method`, `formPayload`, `waitlistPosition` | opportunity, volunteer, conversation |
| Conversation | Диалог по заявке | `applicationId`, `volunteerId`, `organizerId`, `opportunityId` | application, users, opportunity, messages, reads, org metadata |
| Message | Сообщение | `conversationId`, `senderId`, `text`, `isSystem`, `createdAt` | conversation, sender, attachments |
| Review | Отзыв | `authorId`, `targetId`, `targetType`, `opportunityId`, `rating`, `text`, sentiment fields | author, opportunity |
| ModerationReport | Жалоба | `status`, `targetType`, `targetId`, `reason`, `reporterId`, `assignedToUserId` | reporter, assigned moderator, history |
| HourEntry | Учёт часов | `volunteerId`, `opportunityId`, `organizerId`, `date`, `hours`, `status` | volunteer, opportunity, organizer |
| Certificate | Сертификат | `volunteerId`, `issuedAt`, `periodLabel`, `hoursTotal`, `verifiedByUserId` | volunteer |
| Notification | Уведомление | `userId`, `type`, `title`, `body`, `link`, `read` | user |
| AuditEvent | Audit log | `actorId`, `actorRole`, `action`, `targetType`, `targetId`, `details` | actor |
| ProductEvent | Product analytics event | `name`, `actorId`, `actorRole`, `occurredAt`, `props` | optional actor |
| Badge/UserBadge | Достижения | badge metadata, earned/seen user badges | users |
| VolunteerDNA | Профиль DNA | `userId`, `dnaType`, scores, answers | user |
| Crisis/Mission | Crisis response and mission management | crisis status/severity, mission tasks/volunteers | crisis, missions, users |
| Mentorship | Наставничество | `mentorId`, `menteeId`, `status` | users |
| Story | Истории организаций | author/org/content/images | frontend stories |
| Challenge | Челленджи | goal/date/badge/max participants | participants/users |
| VolunteerGroup | Группы волонтёров | leader, inviteCode, members, group applications | users, opportunities |

## Constraints And Indexes

Key constraints:

- `users.email` unique.
- `org_members(organization_id, user_id)` unique.
- `org_invites.token` unique.
- `applications(opportunity_id, volunteer_id)` unique.
- `conversations.application_id` unique.
- `conversation_reads(conversation_id, user_id)` composite primary key.
- `reviews(author_id, opportunity_id)` unique.
- `user_badges(user_id, badge_id)` unique.
- `volunteer_dna.user_id` unique.
- `mission_volunteers(mission_id, user_id)` unique.
- `challenge_participants(challenge_id, user_id)` unique.
- `volunteer_groups.invite_code` unique.
- `group_members(group_id, user_id)` unique.

Important indexes include user role/status, opportunity organizer/category/state flags, application status, conversation participants, moderation status/target/assignee, hour status/date, notifications by read state, audit target/date, product event name/date.

## Migrations

Important recent migrations include:

```text
20260312000001_add_reviews_ml_columns
20260312120000_add_platform_settings_value
20260403000000_add_ab_test_models
20260403140000_add_mentorship
20260403140000_add_skill_marketplace
20260403150000_add_challenges
20260403160000_add_volunteer_groups
20260406000000_sync_all_fields
20260505220359_drop_user_telegram
20260505221944_add_pgvector_embeddings
```

## DBML For Core ERD

Render at: https://dbdiagram.io/d

Caption: `Рисунок X — ER-диаграмма базы данных Volunex`.

```dbml
Enum UserRole {
  GUEST
  VOLUNTEER
  ORGANIZER
  ADMIN
  MODERATOR
}

Enum UserStatus {
  ACTIVE
  SUSPENDED
  DELETED
}

Enum OrgMemberRole {
  OWNER
  MANAGER
  RECRUITER
  CONTENT
  VIEWER
}

Enum OpportunityType {
  Event
  Remote
  LongTerm
}

Enum ApplicationStatus {
  PENDING
  APPROVED
  REJECTED
  CANCELLED
  COMPLETED
  WAITLISTED
}

Enum ModerationReportStatus {
  OPEN
  IN_REVIEW
  RESOLVED
  REJECTED
}

Enum HourEntryStatus {
  PENDING
  APPROVED
  REJECTED
}

Table users {
  id varchar [pk]
  email varchar [unique, not null]
  password_hash varchar [not null]
  name varchar [not null]
  role UserRole [not null]
  status UserStatus [not null]
  company_id varchar
  skills varchar[]
  city varchar
  geo_lat decimal
  geo_lng decimal
  impact_hours int
  current_streak int
  profile_embedding vector
  created_at timestamp
  updated_at timestamp
}

Table companies {
  id varchar [pk]
  name varchar
  slug varchar [unique]
  industry varchar
  employee_count int
  created_at timestamp
  updated_at timestamp
}

Table organizations {
  id varchar [pk]
  name varchar [not null]
  type varchar
  address varchar
  contact_email varchar
  contact_phone varchar
  is_verified boolean
  avg_rating float
  review_count int
  created_at timestamp
  updated_at timestamp
}

Table org_members {
  id varchar [pk]
  organization_id varchar [not null]
  user_id varchar [not null]
  role OrgMemberRole [not null]
  added_at timestamp
  invited_by_user_id varchar
  indexes {
    (organization_id, user_id) [unique]
  }
}

Table org_invites {
  id varchar [pk]
  organization_id varchar [not null]
  email varchar [not null]
  role OrgMemberRole [not null]
  token varchar [unique, not null]
  status varchar [not null]
  created_by_user_id varchar [not null]
  accepted_by_user_id varchar
  created_at timestamp
  accepted_at timestamp
  revoked_at timestamp
}

Table opportunities {
  id varchar [pk]
  title varchar [not null]
  organizer_id varchar [not null]
  organization_id varchar [not null]
  organization_name varchar
  location varchar
  geo_lat decimal
  geo_lng decimal
  date varchar
  type OpportunityType
  description text
  image_url varchar
  category varchar
  spots_total int
  spots_filled int
  tags varchar[]
  is_archived boolean
  is_closed boolean
  is_hidden boolean
  is_draft boolean
  form_schema json
  embedding vector
  created_at timestamp
  updated_at timestamp
}

Table applications {
  id varchar [pk]
  opportunity_id varchar [not null]
  volunteer_id varchar [not null]
  status ApplicationStatus [not null]
  applied_date timestamp
  method varchar
  form_payload json
  waitlist_position int
  completed_at timestamp
  thank_you_sent boolean
  review_request_sent boolean
  indexes {
    (opportunity_id, volunteer_id) [unique]
  }
}

Table conversations {
  id varchar [pk]
  application_id varchar [unique, not null]
  volunteer_id varchar [not null]
  organizer_id varchar [not null]
  opportunity_id varchar [not null]
  created_at timestamp
  updated_at timestamp
}

Table conversation_reads {
  conversation_id varchar [not null]
  user_id varchar [not null]
  read_at timestamp
  indexes {
    (conversation_id, user_id) [pk]
  }
}

Table messages {
  id varchar [pk]
  conversation_id varchar [not null]
  sender_id varchar [not null]
  text text [not null]
  is_system boolean
  created_at timestamp
}

Table reviews {
  id varchar [pk]
  author_id varchar [not null]
  target_id varchar [not null]
  target_type varchar [not null]
  opportunity_id varchar [not null]
  rating int
  text text
  sentiment_label varchar
  sentiment_score float
  emotions varchar[]
  aspects json
  analyzed_at timestamp
  created_at timestamp
  updated_at timestamp
  indexes {
    (author_id, opportunity_id) [unique]
  }
}

Table moderation_reports {
  id varchar [pk]
  status ModerationReportStatus
  target_type varchar
  target_id varchar
  target_label varchar
  reason varchar
  details text
  reporter_id varchar
  assigned_to_user_id varchar
  created_at timestamp
  updated_at timestamp
}

Table moderation_report_history {
  id varchar [pk]
  report_id varchar [not null]
  actor_id varchar [not null]
  action varchar
  from_status varchar
  to_status varchar
  note text
  created_at timestamp
}

Table hour_entries {
  id varchar [pk]
  volunteer_id varchar [not null]
  opportunity_id varchar [not null]
  organizer_id varchar [not null]
  date date
  hours decimal
  status HourEntryStatus
  reviewer_note text
  created_at timestamp
  updated_at timestamp
}

Table certificates {
  id varchar [pk]
  volunteer_id varchar [not null]
  issued_at timestamp
  period_label varchar
  hours_total decimal
  signed_at timestamp
  verified_by_user_id varchar
}

Table notifications {
  id varchar [pk]
  user_id varchar [not null]
  type varchar
  title varchar
  body text
  link varchar
  read boolean
  created_at timestamp
}

Table audit_events {
  id varchar [pk]
  actor_id varchar [not null]
  actor_role UserRole
  action varchar
  target_type varchar
  target_id varchar
  details json
  created_at timestamp
}

Table badges {
  id varchar [pk]
  name varchar
  description text
  emoji varchar
  color varchar
  category varchar
}

Table user_badges {
  id varchar [pk]
  user_id varchar [not null]
  badge_id varchar [not null]
  earned_at timestamp
  seen_at timestamp
  indexes {
    (user_id, badge_id) [unique]
  }
}

Table volunteer_dna {
  id varchar [pk]
  user_id varchar [unique, not null]
  dna_type varchar
  leader_score float
  executor_score float
  creator_score float
  organizer_score float
  mediator_score float
  answers json
  completed_at timestamp
}

Table challenges {
  id varchar [pk]
  title varchar
  description text
  goal_type varchar
  goal_value int
  start_date timestamp
  end_date timestamp
  badge_id varchar
}

Table challenge_participants {
  id varchar [pk]
  challenge_id varchar [not null]
  user_id varchar [not null]
  progress float
  completed boolean
  joined_at timestamp
  indexes {
    (challenge_id, user_id) [unique]
  }
}

Ref: users.company_id > companies.id
Ref: org_members.organization_id > organizations.id
Ref: org_members.user_id > users.id
Ref: org_members.invited_by_user_id > users.id
Ref: org_invites.organization_id > organizations.id
Ref: org_invites.created_by_user_id > users.id
Ref: org_invites.accepted_by_user_id > users.id
Ref: opportunities.organizer_id > users.id
Ref: opportunities.organization_id > organizations.id
Ref: applications.opportunity_id > opportunities.id
Ref: applications.volunteer_id > users.id
Ref: conversations.application_id > applications.id
Ref: conversations.volunteer_id > users.id
Ref: conversations.organizer_id > users.id
Ref: conversations.opportunity_id > opportunities.id
Ref: conversation_reads.conversation_id > conversations.id
Ref: conversation_reads.user_id > users.id
Ref: messages.conversation_id > conversations.id
Ref: messages.sender_id > users.id
Ref: reviews.author_id > users.id
Ref: reviews.opportunity_id > opportunities.id
Ref: moderation_reports.reporter_id > users.id
Ref: moderation_reports.assigned_to_user_id > users.id
Ref: moderation_report_history.report_id > moderation_reports.id
Ref: moderation_report_history.actor_id > users.id
Ref: hour_entries.volunteer_id > users.id
Ref: hour_entries.opportunity_id > opportunities.id
Ref: hour_entries.organizer_id > users.id
Ref: certificates.volunteer_id > users.id
Ref: notifications.user_id > users.id
Ref: audit_events.actor_id > users.id
Ref: user_badges.user_id > users.id
Ref: user_badges.badge_id > badges.id
Ref: volunteer_dna.user_id > users.id
Ref: challenge_participants.challenge_id > challenges.id
Ref: challenge_participants.user_id > users.id
```

## Omitted Secondary Tables

The DBML above is a core ERD. Secondary/domain tables omitted or simplified for readability: refresh/password tokens, email logs, product events details, org conversation metadata, quick replies, attachments, platform settings, skill marketplace, crisis/mission details, mentorship, stories, volunteer groups, group applications.
