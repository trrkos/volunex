# 01. Git, Stack, Architecture

## Git / Текущий Статус

| Параметр | Значение |
|---|---|
| Branch | `main` |
| HEAD | `32f13be1fae4947851d85d3d7ff323208f0a5358` |
| Remote | `origin https://github.com/trrkos48/volunex.git` |
| Working tree до создания snapshot-файлов | clean |
| Staged до создания snapshot-файлов | нет |
| Untracked до создания snapshot-файлов | нет |

Последние 15 коммитов:

```text
32f13be fix(search): align catalog and map project filtering
ed06c25 fix(assistant): preserve context across follow-up prompts
a7d4f16 fix(ui): make volunteer assistant expandable
b9f06d4 fix(demo): polish final QA routing and recommendation copy
78f750e fix(catalog): debounce opportunity search input
66c7bdf fix(catalog): include location in local search filtering
6097a55 chore(seed): expand demo dataset for AI flows
b51407d fix(assistant): tighten intent-aware retrieval and catalog filtering
4a54d38 fix(demo): polish AI recommendations and assistant UX
825e537 feat(assistant): add RAG assistant with LLM fallback
b138372 feat(ml): add optional LightFM collaborative filtering
bacec44 feat(ml): add recommendation evaluation framework
1cd4af5 feat(ml): add neural sentiment analysis
d2e2539 feat(ml): add cross-encoder reranking
9b7b9ae feat(ml): swap TF-IDF for E5 embeddings with pgvector and HNSW
```

## Верхнеуровневая Структура Репозитория

| Путь | Назначение |
|---|---|
| `App.tsx`, `components/`, `src/`, `hooks/`, `services/`, `store/`, `utils/` | React/Vite frontend, страницы, виджеты, API-клиенты, состояние и утилиты |
| `backend/` | NestJS backend, Prisma schema, seed, REST/RPC endpoints, guards, modules |
| `ml-service/` | Python FastAPI ML-сервис: embeddings, рекомендации, reranker, sentiment, RAG assistant |
| `docs/` | Техническая документация проекта |
| `e2e/`, `tests/`, `backend/src/**/*.spec.ts`, `ml-service/tests/` | Playwright, Vitest, Jest, pytest проверки |
| `docker-compose*.yml`, `Dockerfile.frontend`, backend/ml Dockerfiles | Локальный и Docker-based запуск |
| `public/`, `locales/`, `index.html`, `index.tsx`, `index.css` | Статика, i18n, entrypoints и глобальные стили |

В репозитории также есть служебные и build/cache каталоги (`node_modules`, `dist`, `playwright-report`, `test-results`), которые не должны попадать в scoped commits.

## Технологический Стек

| Слой | Технологии | Назначение |
|---|---|---|
| Frontend | React 19, TypeScript, Vite, React Router DOM 7, Tailwind CSS, lucide-react, framer-motion, Zustand, i18next, MapLibre/react-map-gl, Recharts | SPA-интерфейс, роли, каталог, карта, dashboard, assistant, рекомендации |
| Backend | NestJS 11, TypeScript, Prisma 6, Passport/JWT, Swagger, Socket.IO, Schedule, Throttler | REST API, auth, бизнес-логика, роли, модули, realtime/inbox, интеграция с ML |
| Database | PostgreSQL 16 + pgvector | Основное хранилище данных, vector columns для E5 embeddings |
| Cache/infra | Redis 7, ioredis, throttler-storage-redis | Кэш/сессии/ограничение запросов и вспомогательная инфраструктура |
| ML Service | FastAPI, Uvicorn, sentence-transformers, transformers, scikit-learn, scipy, numpy, pandas, LightFM, pgvector client | Embeddings, hybrid recommendations, reranking, sentiment, RAG assistant |
| QA | ESLint, Vite build, Jest, Vitest, Playwright, pytest, Python compileall, Docker healthchecks | Регрессия, smoke, unit/integration проверки |
| Deployment/local | Docker Compose local-full, Docker images for backend/frontend/ml, named volumes | Локальная full-stack среда с PostgreSQL, Redis, backend, frontend, ML |

## Общая Архитектура Системы

Volunex построен как full-stack web application с отдельным ML-сервисом.

1. Пользователь работает во frontend SPA на `http://localhost:3000`.
2. Frontend вызывает NestJS backend на `http://localhost:3001`.
3. Backend хранит доменные данные в PostgreSQL и использует Prisma как ORM.
4. Для векторного поиска и рекомендаций backend использует embedding-поля в PostgreSQL/pgvector и при необходимости вызывает ML-сервис.
5. ML-сервис на FastAPI доступен на `http://localhost:8000` и предоставляет endpoints для embeddings, рекомендаций, sentiment и RAG assistant.
6. Redis подключён к backend для инфраструктурных задач: throttling/cache/server-side state.
7. Docker Compose local-full поднимает PostgreSQL, Redis, backend, frontend и ml-service в одной локальной среде.

## Основные HTTP-Потоки

| Поток | Цепочка |
|---|---|
| Каталог | Frontend `/opportunities` -> Backend `GET /opportunities` -> PostgreSQL |
| AI-search | Frontend `/search` -> Backend `POST /opportunities/search` -> intent extraction/filtering -> pgvector/ML/fallback -> Frontend cards |
| Assistant | Frontend `ChatAssistant` -> Backend `POST /assistant/chat` -> intent/slot filling -> retrieval -> ML `/assistant/rag-chat` -> answer/cards |
| Рекомендации | Frontend `/recommendations` -> Backend `GET /recommendations` -> DB profile/history + ML `/hybrid-recommend` -> cards |
| Отзывы/sentiment | Backend reviews flow -> ML `/sentiment/analyze` -> sentiment fields / aggregate |
| Модерация/admin | Frontend protected pages -> Backend guarded endpoints -> DB/audit |

## Docker Compose Local-Full

| Service | Image/build | Port | Health |
|---|---|---|---|
| `postgres` | `pgvector/pgvector:pg16` | `5432` | `pg_isready` |
| `redis` | `redis:7-alpine` | `6379` | `redis-cli ping` |
| `ml-service` | `volunex-ml-service` | `8000` | `GET /health` |
| `backend` | `volunex-backend` | `3001` | `GET /health` |
| `frontend` | `volunex-backend` image with Vite command | `3000` | HTTP check on port 3000 |

Backend startup in local-full runs Prisma generate, migrate deploy, seed, build, then starts `dist/main.js`. The seed is deterministic/idempotent and should not require `migrate reset`.

## Fallback-Механизмы

| Component | Fallback |
|---|---|
| E5 recommendation similarity | precomputed E5 -> runtime E5 -> TF-IDF fallback |
| Cross-encoder reranker | returns no rerank if disabled/unavailable |
| LightFM CF | auto/LightFM -> legacy SVD fallback depending on configuration and availability |
| Sentiment | neural sentiment -> lexicon/rule-based sentiment |
| RAG assistant | LLM provider -> deterministic `rule_based_fallback` |
| Assistant query handling | intent/slot rules + safe clarification when query is weak |

## Health Snapshot

Read-only health snapshot:

```text
backend /health: status ok; database ok; redis ok; ml ok
ml-service /health: status ok; version 3.0.0; bert_enabled false
frontend /: HTTP 200
docker compose ps: frontend/backend/ml-service/postgres/redis healthy
```
