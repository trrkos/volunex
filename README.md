# Volunex

**Volunex** — платформа для волонтёрства: волонтёры ищут возможности (мероприятия, удалённые, долгосрочные), откликаются и ведут учёт часов; организаторы создают возможности и управляют заявками; админы и модераторы управляют пользователями и настройками. Всё в одном SPA с бэкендом и отдельным ML-сервисом для рекомендаций и анализа тональности.

## Quick start

Три команды для локального запуска (нужны Node 20+, PostgreSQL 16, Python 3.11):

```bash
# 1. Backend (из корня: backend/.env с DATABASE_URL, JWT_*)
cd backend && npx prisma migrate deploy && npm run dev

# 2. Frontend (в другом терминале)
npm run dev

# 3. ML-сервис (в третьем терминале)
cd ml-service && uvicorn app.main:app --reload --port 8000
```

Фронт: http://localhost:3000. Бэкенд: http://localhost:3001. Health: http://localhost:3001/health. Swagger: http://localhost:3001/api/docs.

## Документация

| Документ | О чём |
|----------|--------|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Архитектура: три сервиса, REST vs RPC, Zustand, пагинация, JWT, гибридный рекомендатель |
| [docs/FRONTEND.md](docs/FRONTEND.md) | React: стек, роутинг, Zustand, API, страницы, бандлы, i18n, ошибки API, SEO |
| [docs/COMPONENTS.md](docs/COMPONENTS.md) | Все страницы и UI-компоненты (справочник) |
| [docs/BACKEND.md](docs/BACKEND.md) | NestJS: модули, эндпоинты, авторизация, WebSocket, загрузки, безопасность |
| [docs/RPC-LEGACY.md](docs/RPC-LEGACY.md) | RPC (deprecated): полный список методов и соответствие REST |
| [docs/WEBSOCKET.md](docs/WEBSOCKET.md) | WebSocket: чат и уведомления — события, комнаты, форматы |
| [docs/DATABASE.md](docs/DATABASE.md) | PostgreSQL + Prisma: модели, enum'ы, миграции, seed |
| [docs/ML-SERVICE.md](docs/ML-SERVICE.md) | Python ML: рекомендации, sentiment, алгоритмы, веса, деградация |
| [docs/TESTING.md](docs/TESTING.md) | Тесты: backend (Jest), ML (pytest), frontend (Vitest), E2E (Playwright) |
| [docs/E2E.md](docs/E2E.md) | E2E-сценарии Playwright: описание и тестовые пользователи |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Локальная установка, переменные окружения, Docker, production |
| [docs/MONITORING.md](docs/MONITORING.md) | Health, логи, метрики, алерты |
| [docs/I18N.md](docs/I18N.md) | Локализация: структура, ключи, ошибки API |
| [docs/BADGES-NOTIFICATIONS.md](docs/BADGES-NOTIFICATIONS.md) | Бейджи и уведомления: когда создаются, API, real-time |
| [docs/CHANGES.md](docs/CHANGES.md) | Недавние изменения: рефакторинг, баги, безопасность, тесты |

Полная системная документация (один большой файл) — [docs/FULL-SYSTEM-DOCUMENTATION.md](docs/FULL-SYSTEM-DOCUMENTATION.md). Деплой на сервер — [deploy/README.md](deploy/README.md).

## Версия и статус

- **Версия:** 0.0.0 (frontend и backend в `package.json`).
- **Тесты:** backend unit (Jest), ML (pytest 29), E2E (Playwright) — все проходят; frontend unit (Vitest) — см. [docs/TESTING.md](docs/TESTING.md).

## Стек (кратко)

| Часть | Технологии |
|-------|------------|
| Frontend | React 19, Vite, TypeScript, Tailwind, Framer Motion, Zustand, i18n |
| Backend | NestJS 11, Prisma, PostgreSQL, JWT + refresh, Socket.IO (чат) |
| ML | Python, FastAPI, TF-IDF / BERT (rubert-tiny2), SVD (CF), гибридный рекомендатель |

Подробности — в соответствующих разделах документации выше.
