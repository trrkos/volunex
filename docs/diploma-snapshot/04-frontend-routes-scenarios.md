# 04. Frontend Routes And User Scenarios

## Frontend Overview

Frontend is a React/Vite SPA. The app shell is in `App.tsx`; pages and feature components are split across `components/`, `src/components/`, `services/`, `store/`, `hooks/`, `utils/`, and `locales/`.

Routing uses React Router. The project also has HashRouter compatibility in `index.tsx` so direct browser URLs such as `/opportunities` are routed into `/#/opportunities`.

## Routes / Pages

| Route/Page | Роль | Назначение |
|---|---|---|
| `/` | Guest/all | Landing page |
| `/opportunities` | Guest/all | Catalog of public opportunities |
| `/opportunities/:id` | Guest/all | Opportunity details |
| `/opportunities/:id/apply` | Volunteer | Apply flow |
| `/map` | Guest/all | Map view with project search and separate address lookup |
| `/search` | Guest/all | AI-search page |
| `/stories` | Guest/all | Organization/user stories |
| `/login`, `/signup`, `/register`, `/forgot-password`, `/reset-password` | Guest | Authentication pages |
| `/profile/:id` | Guest/all | Public profile |
| `/app` | Volunteer | Volunteer dashboard |
| `/app/completed` | Volunteer | Completed participation |
| `/app/leaderboard` | Volunteer | Leaderboard |
| `/app/journey`, `/volunteer/journey` | Volunteer | Journey/impact view |
| `/my-applications` | Volunteer | Volunteer applications |
| `/hours` | Volunteer/Organizer/Admin | Hour tracking |
| `/achievements` | Volunteer | Badges/achievements |
| `/recommendations` | Authenticated roles | Personalized recommendations |
| `/messages` | Authenticated | Conversations/inbox |
| `/settings`, `/me` | Authenticated | User profile/settings |
| `/onboarding` | Volunteer/Organizer | Onboarding |
| `/certificates/verify/:id` | Public | Certificate verification |
| `/volunteer/dna` | Volunteer | Volunteer DNA test/profile |
| `/marketplace` | Volunteer/Organizer | Skill marketplace |
| `/challenges` | Volunteer | Challenges |
| `/volunteer/calendar` | Volunteer | Volunteer calendar |
| `/volunteer/groups` | Volunteer | Volunteer groups |
| `/mentorship` | Volunteer | Mentorship |
| `/org` | Organizer | Organizer dashboard |
| `/org/flow` | Organizer | Organizer workflow board |
| `/org/opportunities/:id/applicants` | Organizer | Candidate list for opportunity |
| `/org/team` | Organizer | Organization team |
| `/org/inbox` | Organizer | Organizer inbox |
| `/org/verification` | Organizer | Organization verification request |
| `/org/stats` | Organizer | Organization analytics |
| `/create-event` | Organizer | Create opportunity |
| `/org/opportunities/:id/edit` | Organizer | Edit opportunity |
| `/my-initiatives` | Organizer | Organizer initiatives |
| `/admin/*` | Admin | Admin layout and sections |
| `/admin/users` | Admin | User management |
| `/admin/moderation` | Admin | Admin moderation section |
| `/admin/moderation-settings` | Admin | Moderation settings |
| `/admin/org-verification` | Admin | Organization verification management |
| `/admin/settings` | Admin | Platform settings |
| `/admin/audit` | Admin | Audit log |
| `/admin/analytics` | Admin | Analytics |
| `/admin/realtime` | Admin | Realtime analytics |
| `/admin/ab-test` | Admin | A/B test dashboard |
| `/admin/export` | Admin | Export |
| `/admin/performance` | Admin | Performance page |
| `/moderator`, `/moderation`, `/moderation/stats`, `/moderation/my-actions`, `/my-reports` | Moderator/Admin | Moderation workspace |
| `/crisis`, `/crisis/:id`, `/crisis/:id/mission` | Authenticated | Crisis and mission control |
| `/join/:token` | Authenticated | Organization invitation acceptance |
| `/403` | All | Forbidden page |
| `*` | All | Not found |

## Important UI Components

| Component | Purpose |
|---|---|
| `components/Opportunities.tsx` | Catalog UI, local display/filtering, pagination/cards |
| `components/SearchPage.tsx` | AI-search page and query behavior |
| `components/MapPage.tsx` | Map project search, project list/cards, map state |
| `components/map/AddressSearch.tsx` | Address/area lookup separated from project search |
| `components/map/MapStats.tsx` | Map counters and category summary |
| `src/components/assistant/ChatAssistant.tsx` | Floating volunteer assistant, quick actions, conversation memory UI |
| Role dashboard components | Volunteer, organizer, admin, moderator dashboards |

## Demo User Scenarios

### 1. Guest Searches Catalog

| Field | Value |
|---|---|
| Goal | Найти подходящий проект без входа |
| Role | Guest |
| Actions | Open `/opportunities`, filter/search by city/category, open detail |
| Expected result | Public active opportunities shown; archived/hidden/closed/draft not shown |
| Components | Frontend catalog, backend `GET /opportunities`, PostgreSQL |

### 2. Guest Searches Map

| Field | Value |
|---|---|
| Goal | Найти проекты по карте |
| Role | Guest |
| Actions | Open `/map`, search projects, optionally use address search to move map |
| Expected result | Project search aligns with catalog search; address lookup does not pretend to search projects |
| Components | MapPage, AddressSearch, backend `GET /opportunities`, map provider |

### 3. Volunteer Gets Recommendations

| Field | Value |
|---|---|
| Goal | Получить персональную подборку |
| Role | Volunteer |
| Actions | Login as volunteer, open `/recommendations` |
| Expected result | Cards with finite scores and human-readable reasons |
| Components | Recommendations page, backend `GET /recommendations`, ML `/hybrid-recommend`, DB profile/history |

### 4. Volunteer Uses AI-Search

| Field | Value |
|---|---|
| Goal | Найти проект свободной фразой |
| Role | Guest/Volunteer |
| Actions | Open `/search`, enter `помочь школьникам` or `животные в Москве` |
| Expected result | Intent-aware results by category/city; weak query asks clarification |
| Components | SearchPage, backend `POST /opportunities/search`, intent extraction, DB/ML |

### 5. Volunteer Uses Assistant With Follow-Ups

| Field | Value |
|---|---|
| Goal | Диалоговый поиск с уточнениями |
| Role | Volunteer |
| Actions | `помочь детям` -> `проекты в Санкт-Петербурге` -> `Найти на выходных` |
| Expected result | Assistant preserves topic/city/format slots and returns children/education projects in the requested city/weekend context |
| Components | ChatAssistant, backend assistant service, ML `/assistant/rag-chat`, DB retrieval |

### 6. Volunteer Applies

| Field | Value |
|---|---|
| Goal | Подать заявку |
| Role | Volunteer |
| Actions | Open detail, click apply, submit form |
| Expected result | Application is created, appears in user path/applications, conversation can be created |
| Components | Apply page, backend applications, DB application/conversation |

### 7. Organizer Processes Application

| Field | Value |
|---|---|
| Goal | Рассмотреть кандидата |
| Role | Organizer |
| Actions | Open `/org/opportunities/:id/applicants`, change status |
| Expected result | Candidate status updates, organizer/volunteer flows reflect change |
| Components | Organizer applicant UI, backend applications, notifications/conversation |

### 8. Organizer Writes In Inbox

| Field | Value |
|---|---|
| Goal | Общаться с волонтёром |
| Role | Organizer |
| Actions | Open `/org/inbox`, select conversation, send message |
| Expected result | Message visible in thread and volunteer messages |
| Components | Conversations/messages modules, Socket.IO/realtime where used |

### 9. Volunteer Leaves Review

| Field | Value |
|---|---|
| Goal | Оценить участие |
| Role | Volunteer |
| Actions | Submit review after completed application |
| Expected result | Review saved, sentiment fields can be analyzed |
| Components | Reviews module, ML sentiment |

### 10. Sentiment Analyzes Review

| Field | Value |
|---|---|
| Goal | Получить тональность отзыва |
| Role | System |
| Actions | Backend calls ML `/sentiment/analyze` |
| Expected result | sentiment label/score/aspects/emotions stored or displayed in aggregate |
| Components | Reviews service, ML sentiment analyzer |

### 11. Moderator Handles Report

| Field | Value |
|---|---|
| Goal | Рассмотреть жалобу |
| Role | Moderator/Admin |
| Actions | Open `/moderation`, assign/update report |
| Expected result | Report status/history changes |
| Components | Moderation module, history entries, role guards |

### 12. Admin Manages Platform

| Field | Value |
|---|---|
| Goal | Управлять пользователями/организациями/настройками |
| Role | Admin |
| Actions | Open `/admin/users`, `/admin/org-verification`, `/admin/settings` |
| Expected result | Admin-only protected pages and endpoints work |
| Components | Admin module, org verification, audit, settings |

### 13. Map And Catalog Use Consistent Search

| Field | Value |
|---|---|
| Goal | Карта и каталог не расходятся по результатам |
| Role | Guest/all |
| Actions | Query `помочь детям Санкт-Петербург` in catalog and map project search |
| Expected result | Backend-filtered results are not dropped by local UI filtering; map clears stale cards |
| Components | Opportunities, MapPage, opportunities backend service |

## Screenshot Candidates For Report

- Landing page.
- Catalog with rich demo cards.
- Opportunity details.
- Map project search with separated address search.
- AI-search results for `помочь школьникам`.
- Assistant multi-turn scenario.
- Recommendations page with expanded reason.
- Volunteer dashboard/path/hours/certificates.
- Organizer applicants/inbox.
- Moderator queue.
- Admin users/org verification.
