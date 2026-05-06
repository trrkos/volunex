# Volunex Diploma Snapshot

Дата снимка: 2026-05-07.

Этот каталог содержит актуальный source-of-truth snapshot проекта Volunex для дипломной пояснительной записки. Файлы составлены по текущему состоянию ветки `main` и локального full-stack окружения без stage, commit и push.

## Файлы

| Файл | Тема |
|---|---|
| `01-git-stack-architecture.md` | Git-статус, структура репозитория, стек, общая архитектура и Docker Compose |
| `02-backend-api-roles.md` | Backend-модули, основные API и роли доступа |
| `03-database-erd-dbml.md` | Prisma/БД, сущности, связи, enum, DBML для ER-диаграммы |
| `04-frontend-routes-scenarios.md` | Frontend routes/pages и пользовательские demo-сценарии |
| `05-ml-ai-flows.md` | ML/AI компоненты, endpoints и цепочки рекомендаций, AI-search, assistant, sentiment |
| `06-demo-evaluation-testing.md` | Demo dataset, evaluation, testing и health snapshot |
| `07-diagrams-figures-tables-risks.md` | Mermaid-диаграммы, список рисунков/таблиц, риски и ограничения |

## Source-Of-Truth Notes

- Git HEAD на момент сбора: `32f13be1fae4947851d85d3d7ff323208f0a5358`.
- Ветка: `main`.
- До создания этих файлов working tree был clean.
- Локальные сервисы Docker Compose были healthy: frontend, backend, ml-service, PostgreSQL, Redis.
- Локальная БД была прочитана read-only для demo counts.
- В локальной БД на момент снимка: `users.profile_embedding` заполнены у 84 пользователей, но `opportunities.embedding` равен `0` заполненных строк. Это зафиксировано как открытый вопрос/ограничение снимка, а не исправлялось в рамках документационного прохода.

## Где Рендерить Диаграммы

- DBML: https://dbdiagram.io/d
- Mermaid: https://mermaid.live/

## Что Не Делалось

- Не изменялся код приложения.
- Не запускался `migrate reset`.
- Не удалялись volumes.
- Не менялись `.env`.
- Не выполнялись stage/commit/push.
