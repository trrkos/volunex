# 07. Diagrams, Figures, Tables, Risks

Render Mermaid diagrams at: https://mermaid.live/

## Mermaid 1 — Общая Архитектура Системы

Caption: `Рисунок X — Общая архитектура системы Volunex`.

```mermaid
flowchart LR
  User["Пользователь: guest / volunteer / organizer / moderator / admin"]
  Frontend["React + Vite frontend<br/>localhost:3000"]
  Backend["NestJS backend<br/>localhost:3001"]
  DB["PostgreSQL 16 + pgvector"]
  Redis["Redis"]
  ML["FastAPI ML service<br/>localhost:8000"]

  User --> Frontend
  Frontend -->|"REST / auth cookies / JSON"| Backend
  Backend -->|"Prisma"| DB
  Backend -->|"cache / throttling / state"| Redis
  Backend -->|"embed / recommend / sentiment / rag-chat"| ML
  ML -->|"optional vector payloads / model output"| Backend
```

## Mermaid 2 — Deployment Docker Compose

Caption: `Рисунок X — Deployment-схема Docker Compose local-full`.

```mermaid
flowchart TB
  subgraph Compose["docker-compose.local-full.yml"]
    Frontend["frontend<br/>Vite dev server<br/>3000"]
    Backend["backend<br/>NestJS dist/main.js<br/>3001"]
    ML["ml-service<br/>FastAPI/Uvicorn<br/>8000"]
    Postgres["postgres<br/>pgvector/pgvector:pg16<br/>5432"]
    Redis["redis:7-alpine<br/>6379"]
    PGVol["volunex-local-pgdata"]
    HFVol["volunex-hf-cache"]
  end

  Frontend --> Backend
  Backend --> Postgres
  Backend --> Redis
  Backend --> ML
  Postgres --- PGVol
  ML --- HFVol
```

## Mermaid 3 — Use Case Diagram By Roles

Caption: `Рисунок X — Use Case diagram ролей Volunex`.

```mermaid
flowchart LR
  Guest["Guest"]
  Volunteer["Volunteer"]
  Organizer["Organizer"]
  Moderator["Moderator"]
  Admin["Admin"]

  Catalog["Смотреть каталог/карту"]
  Search["AI-search"]
  Assistant["Assistant"]
  Apply["Подать заявку"]
  Recs["Получить рекомендации"]
  Review["Оставить отзыв"]
  Hours["Учёт часов"]
  OrgOpp["Создать/редактировать проект"]
  Applicants["Обработать заявки"]
  Inbox["Inbox/сообщения"]
  Reports["Модерация жалоб"]
  Users["Управление пользователями"]
  Settings["Настройки/audit/export"]

  Guest --> Catalog
  Guest --> Search
  Volunteer --> Catalog
  Volunteer --> Search
  Volunteer --> Assistant
  Volunteer --> Apply
  Volunteer --> Recs
  Volunteer --> Review
  Volunteer --> Hours
  Organizer --> OrgOpp
  Organizer --> Applicants
  Organizer --> Inbox
  Organizer --> Hours
  Moderator --> Reports
  Admin --> Reports
  Admin --> Users
  Admin --> Settings
```

## Mermaid 4 — Sequence: Recommendations

Caption: `Рисунок X — Последовательность получения рекомендаций`.

```mermaid
sequenceDiagram
  actor V as Volunteer
  participant FE as Frontend /recommendations
  participant BE as Backend Recommendations
  participant DB as PostgreSQL
  participant ML as ML /hybrid-recommend

  V->>FE: open recommendations page
  FE->>BE: GET /recommendations?limit=10
  BE->>DB: load user profile, interactions, opportunities
  BE->>ML: POST /hybrid-recommend
  ML-->>BE: ranked opportunities, scores, reasons
  BE->>BE: sanitize UI-facing reasons
  BE-->>FE: recommendation cards
  FE-->>V: render cards and details
```

## Mermaid 5 — Sequence: AI-Search

Caption: `Рисунок X — Последовательность AI-search`.

```mermaid
sequenceDiagram
  actor U as User
  participant FE as SearchPage
  participant BE as Backend /opportunities/search
  participant Intent as Intent Extraction
  participant DB as PostgreSQL/pgvector
  participant ML as ML Service

  U->>FE: "помочь школьникам"
  FE->>BE: POST /opportunities/search
  BE->>Intent: extract categories/city/format/weakness
  Intent-->>BE: children + education, weak=false
  BE->>DB: query active public opportunities
  BE->>ML: optional semantic scoring/rerank
  ML-->>BE: scores if used
  BE-->>FE: filtered/ranked cards
  FE-->>U: human-readable result list
```

## Mermaid 6 — Sequence: RAG Assistant

Caption: `Рисунок X — Последовательность работы RAG assistant`.

```mermaid
sequenceDiagram
  actor V as Volunteer
  participant Chat as ChatAssistant
  participant BE as Backend /assistant/chat
  participant State as Intent + Slot Filling
  participant DB as PostgreSQL
  participant ML as ML /assistant/rag-chat
  participant LLM as Optional LLM Provider

  V->>Chat: "помочь детям"
  Chat->>BE: message + fresh conversationHistory
  BE->>State: extract/merge lastTopic, lastCity, lastFormat
  State-->>BE: merged intent
  BE->>DB: retrieve context opportunities
  BE->>ML: message + context items + history
  ML->>LLM: generate from context if provider enabled
  LLM-->>ML: answer or unavailable
  ML-->>BE: rag answer or rule_based_fallback
  BE-->>Chat: answer + referencedOpportunityIds + cards
  Chat-->>V: assistant response
```

## Mermaid 7 — Flowchart: ML Recommendation Pipeline

Caption: `Рисунок X — Pipeline гибридных рекомендаций`.

```mermaid
flowchart TB
  Input["Volunteer profile + candidate opportunities + interactions"]
  Semantic["Semantic similarity<br/>precomputed E5 / runtime E5 / TF-IDF fallback"]
  CF["Collaborative filtering<br/>LightFM or legacy SVD"]
  Rules["Rule score<br/>city, geo distance, category overlap"]
  Review["Review affinity / sentiment boost"]
  Rerank["Optional cross-encoder rerank"]
  Mix["Weighted finalScore"]
  Sanitize["Backend reason sanitization"]
  Cards["Frontend recommendation cards"]

  Input --> Semantic
  Input --> CF
  Input --> Rules
  Input --> Review
  Semantic --> Rerank
  CF --> Mix
  Rules --> Mix
  Review --> Mix
  Rerank --> Mix
  Mix --> Sanitize
  Sanitize --> Cards
```

## Mermaid 8 — Flowchart: Assistant Slot Filling

Caption: `Рисунок X — Assistant slot filling и conversation memory`.

```mermaid
flowchart TD
  Msg["New user message"]
  Quick{"Quick action?"}
  Local["Handle locally<br/>ask city / show topics"]
  Extract["Extract current intent<br/>topic, city, format, weak"]
  History["Read fresh client history"]
  Merge["Merge slots<br/>lastTopic + lastCity + lastFormat"]
  NewCity{"New city present?"}
  ReplaceCity["Replace lastCity"]
  NewTopic{"New topic present?"}
  KeepCity["Keep lastCity when topic changes"]
  FormatOnly{"Format-only message?"}
  UsePrevious["Use previous topic/city + new format"]
  Query["Build retrieval query"]
  Clarify["Ask clarification"]

  Msg --> Quick
  Quick -- yes, service action --> Local
  Quick -- no / send_query --> Extract
  Extract --> History
  History --> Merge
  Merge --> NewCity
  NewCity -- yes --> ReplaceCity --> Query
  NewCity -- no --> NewTopic
  NewTopic -- yes --> KeepCity --> Query
  NewTopic -- no --> FormatOnly
  FormatOnly -- yes --> UsePrevious --> Query
  FormatOnly -- no and weak --> Clarify
  FormatOnly -- no and clear --> Query
```

## Mermaid 9 — Flowchart: Review Sentiment Pipeline

Caption: `Рисунок X — Pipeline анализа тональности отзывов`.

```mermaid
flowchart LR
  Review["Review text + rating"]
  Neural["Neural sentiment<br/>rubert tiny balanced"]
  Lexicon["Lexicon analyzer<br/>negations, aspects, emotions"]
  Merge["Hybrid sentiment result"]
  Store["Review sentiment fields"]
  Aggregate["Opportunity sentiment aggregate"]
  Recs["sentimentBoost / recommendation context"]

  Review --> Neural
  Review --> Lexicon
  Neural -- available --> Merge
  Neural -- unavailable --> Lexicon
  Lexicon --> Merge
  Merge --> Store
  Store --> Aggregate
  Aggregate --> Recs
```

## Mermaid 10 — Flowchart: QA / Testing Process

Caption: `Рисунок X — Процесс QA и регрессионного тестирования`.

```mermaid
flowchart TB
  Status["git status / logs / compose ps"]
  Build["frontend/backend lint + build"]
  Tests["backend Jest + ML pytest + compileall"]
  Health["backend/ml/frontend health"]
  API["API smoke<br/>catalog, search, assistant, recommendations"]
  Browser["Browser smoke<br/>guest, volunteer, organizer, admin, moderator"]
  UX["UX sanity<br/>labels, technical markers, weak query, city logic"]
  Report["QA report / residual risks"]

  Status --> Build
  Build --> Tests
  Tests --> Health
  Health --> API
  API --> Browser
  Browser --> UX
  UX --> Report
```

## Figures List

| № | Название рисунка | Тип | Источник |
|---|---|---|---|
| 1 | Общая архитектура системы Volunex | Mermaid architecture | `07-diagrams-figures-tables-risks.md` |
| 2 | Deployment-схема Docker Compose | Mermaid deployment | `docker-compose.local-full.yml` + diagram |
| 3 | ER-диаграмма базы данных Volunex | DBML/dbdiagram | `03-database-erd-dbml.md` |
| 4 | Use Case diagram по ролям | Mermaid use case | `07-diagrams-figures-tables-risks.md` |
| 5 | Последовательность получения рекомендаций | Mermaid sequence | `07-diagrams-figures-tables-risks.md` |
| 6 | Последовательность AI-search | Mermaid sequence | `07-diagrams-figures-tables-risks.md` |
| 7 | Последовательность RAG assistant | Mermaid sequence | `07-diagrams-figures-tables-risks.md` |
| 8 | Pipeline гибридных рекомендаций | Mermaid flowchart | `07-diagrams-figures-tables-risks.md` |
| 9 | Assistant slot filling и conversation memory | Mermaid flowchart | `07-diagrams-figures-tables-risks.md` |
| 10 | Pipeline анализа тональности отзывов | Mermaid flowchart | `07-diagrams-figures-tables-risks.md` |
| 11 | Процесс QA и регрессионного тестирования | Mermaid flowchart | `07-diagrams-figures-tables-risks.md` |
| 12 | Demo dataset coverage | Table/chart from counts | `06-demo-evaluation-testing.md` |
| 13+ | Скриншоты интерфейса: каталог, карта, assistant, рекомендации, organizer, admin, moderation | Screenshots | Browser/manual screenshots |

## Tables List

| № | Название таблицы | Раздел |
|---|---|---|
| 1 | Технологический стек Volunex | Архитектура |
| 2 | Docker Compose services | Архитектура/deployment |
| 3 | Backend modules and endpoints | Backend |
| 4 | Матрица ролей и доступа | Backend/security |
| 5 | Основные сущности базы данных | Database |
| 6 | Constraints and indexes | Database |
| 7 | Frontend routes/pages | Frontend |
| 8 | Пользовательские demo-сценарии | User scenarios |
| 9 | ML/AI components classification | ML |
| 10 | ML service endpoints | ML API |
| 11 | Demo dataset counts | Demo data |
| 12 | Category/city coverage | Demo data |
| 13 | Evaluation metrics and results | Evaluation |
| 14 | Testing matrix | Testing |
| 15 | Risks and limitations | Conclusion |

## Risks And Limitations

| Risk / limitation | Explanation |
|---|---|
| Synthetic demo data | Dataset is designed for demo coverage, not real-world statistical inference. |
| Real DB evaluation small | DB evaluation has 21 evaluated users in docs; results are indicative smoke validation. |
| Opportunity embeddings missing locally | Current local DB snapshot shows `0` opportunity embeddings. Backfill script exists but was not run during documentation pass. |
| LLM disabled by default | `LLM_PROVIDER=disabled` means assistant uses deterministic fallback unless provider is configured. |
| Assistant fallback is not full generative LLM | Safe fallback lists retrieved context, but does not provide open-ended generation. |
| Map only pins geo-capable projects | Remote/non-geo opportunities cannot be pinned and need list representation or accepted limitation. |
| LightFM mixed results | LightFM validated as optional engine, but not an unconditional quality win. |
| Relevance scores are not calibrated probability | UI percentages/badges should not be described as true probabilities. |
| Production readiness requires ops work | Monitoring, secrets, backups, observability, rate limits and deployment hardening are required for production. |
| Placeholder images | Some demo images are generated/category placeholders, not real event photos. |

## Open Questions / Not Confirmed

- Full lint/build/test suite was not re-run during this documentation pass to avoid generating new build artifacts; only health and DB read-only checks were performed.
- Browser smoke screenshots were not regenerated in this pass.
- The local DB opportunity embeddings count conflicts with the intended ML/pgvector demo state; run the existing backfill script before a final ML-heavy demo if opportunity vector retrieval must be shown from DB embeddings.
- Exact production deployment target is not documented here; current snapshot focuses on local Docker Compose/full-stack demo architecture.
