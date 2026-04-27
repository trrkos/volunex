# VOLUNEX

**VOLUNEX** — платформа для координации волонтёрства: волонтёры находят инициативы, откликаются на них и ведут учёт часов; организаторы создают инициативы и управляют заявками; администраторы и модераторы следят за пользователями, контентом и настройками. Система объединяет SPA, backend API, PostgreSQL, Redis и отдельный ML-сервис для рекомендаций и аналитических сценариев.

---

## Минимальные требования

| Компонент | Версия |
|-----------|--------|
| Node.js | **20+** (рекомендуется 22) |
| npm | **9+** |
| Python | **3.11** |
| PostgreSQL | **16** |
| Docker | **24+** (для Docker-запуска) |
| Docker Compose | **2.20+** |

---

## Первый запуск (full Docker)

Это рекомендуемый локальный способ запуска: frontend, backend, PostgreSQL и ML-сервис поднимаются контейнерами из одного compose-файла.

### 1. Подготовить `.env`

```bash
cp .env.example .env
```

Открой `.env` и заполни обязательные поля:

```env
POSTGRES_PASSWORD=любой_надёжный_пароль
JWT_ACCESS_SECRET=строка_32_символа_и_длиннее
JWT_REFRESH_SECRET=другая_строка_32_символа_и_длиннее
```

### 2. Поднять весь проект

```bash
docker compose -f docker-compose.local-full.yml up -d --build
```

Compose использует именованные volumes `volunex-local-pgdata`, `volunex-local-backend-node-modules` и `volunex-local-frontend-node-modules`. Если они уже есть, данные сохранятся; если это первый запуск, Docker создаст их автоматически.

Когда контейнеры запущены и healthy:

| Сервис | URL |
|--------|-----|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:3001 |
| Swagger | http://localhost:3001/api/docs |
| Health backend | http://localhost:3001/health |
| ML-сервис | http://localhost:8000 |
| Health ML | http://localhost:8000/health |
| Redis | localhost:6379 |

### 3. Демо-аккаунты после seed

Seed выполняется автоматически при запуске backend-контейнера.

| Роль | Email | Пароль |
|------|-------|--------|
| Администратор | admin@volunex.local | `AdminVolunex2026!` |
| Модератор | moderator@volunex.local | `VolunexMod2026!` |
| Организатор | organizer@volunex.local | `VolunexOrg2026!` |
| Волонтёр | volunteer@volunex.local | `VolunexVol2026!` |

### Safe cleanup перед демонстрацией

E2E-тесты очищают созданные ими данные автоматически. Если перед защитой нужно вручную убрать только тестовые артефакты без удаления Docker volumes и seed-данных:

```bash
npm run db:demo:cleanup
```

Скрипт удаляет только явно помеченные E2E-артефакты, например инициативы с префиксом `E2E Test Opportunity`. Не используйте `docker compose down -v` для такой очистки.

### 4. Проверить статус

```bash
docker compose -f docker-compose.local-full.yml ps
curl http://localhost:3001/health
curl http://localhost:8000/health
```

### 5. BERT (опционально, требует ~700 MB)

```bash
WITH_BERT=true docker compose -f docker-compose.local-full.yml up -d --build
```

---

## Локальный запуск (без Docker)

### Шаг 1 — Backend

```bash
cd backend
cp .env.example .env
# Заполни DATABASE_URL, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET в .env
npm install
npx prisma migrate deploy
npx prisma db seed      # тестовые данные (необязательно)
npm run dev
# Слушает: http://localhost:3001
```

### Шаг 2 — Frontend (в новом терминале)

```bash
# В корне репозитория
npm install
npm run dev
# Слушает: http://localhost:3000  (или 5173 — см. консоль Vite)
```

### Шаг 3 — ML-сервис (в новом терминале)

```bash
cd ml-service
cp .env.example .env
# USE_BERT=false (по умолчанию) — быстрый запуск без torch

python -m venv venv

# Windows:
.\venv\Scripts\pip install --default-timeout=300 -r requirements.txt
# Linux/macOS:
venv/bin/pip install -r requirements.txt

# При необходимости BERT:
# pip install -r requirements-bert.txt --extra-index-url https://download.pytorch.org/whl/cpu

# Windows:
.\venv\Scripts\uvicorn app.main:app --reload --port 8000
# Linux/macOS:
venv/bin/uvicorn app.main:app --reload --port 8000
# Слушает: http://localhost:8000
```

---

## Проверка что всё работает

```bash
# Backend health
curl http://localhost:3001/health

# ML health
curl http://localhost:8000/health

# Список возможностей
curl http://localhost:3001/opportunities
```

Ожидаемый ответ `/health` backend для full Docker stack:
```json
{"status":"ok","services":{"database":"ok","redis":"ok","ml":"ok"}}
```

При локальном запуске backend без Redis значение `redis` может быть `disabled`.

---

## Тестовые учётные данные (после seed)

| Роль | Email | Пароль |
|------|-------|--------|
| Администратор | admin@volunex.local | `AdminVolunex2026!` |
| Модератор | moderator@volunex.local | `VolunexMod2026!` |
| Организатор | organizer@volunex.local | `VolunexOrg2026!` |
| Волонтёр | volunteer@volunex.local | `VolunexVol2026!` |

---

## Запуск тестов

```bash
# Backend (Jest)
cd backend && npm test

# ML (pytest)
cd ml-service && python -m pytest tests/ -v

# Frontend (Vitest)
npm run test:run

# E2E (Playwright, нужен запущенный стек)
npm run test:e2e
```

---

## Документация

| Документ | О чём |
|----------|--------|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Архитектура: три сервиса, REST vs RPC, Zustand, пагинация, JWT, рекомендатель |
| [docs/FRONTEND.md](docs/FRONTEND.md) | React: стек, роутинг, Zustand, API, страницы, i18n, SEO |
| [docs/COMPONENTS.md](docs/COMPONENTS.md) | Все страницы и UI-компоненты |
| [docs/BACKEND.md](docs/BACKEND.md) | NestJS: модули, эндпоинты, авторизация, WebSocket, безопасность |
| [docs/ML-SERVICE.md](docs/ML-SERVICE.md) | Python ML: рекомендации, sentiment, алгоритмы, веса, деградация |
| [docs/WEBSOCKET.md](docs/WEBSOCKET.md) | WebSocket: чат и уведомления — события, комнаты, форматы |
| [docs/DATABASE.md](docs/DATABASE.md) | PostgreSQL + Prisma: модели, enum'ы, миграции, seed |
| [docs/TESTING.md](docs/TESTING.md) | Тесты: backend (Jest), ML (pytest), frontend (Vitest), E2E (Playwright) |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Деплой, переменные окружения, Docker, production |
| [docs/DEV-ENV-CHECKLIST.md](docs/DEV-ENV-CHECKLIST.md) | Чеклист: Node, Python, Prisma, k6, Playwright |
| [docs/WINDOWS-SETUP.md](docs/WINDOWS-SETUP.md) | Windows: SSL, install-dev-tools.ps1 |
| [docs/FULL-SYSTEM-DOCUMENTATION.md](docs/FULL-SYSTEM-DOCUMENTATION.md) | Полная документация (один файл) |

---

## Ключевые модули платформы

### Volunteer DNA System

Система психологического профилирования волонтёров на основе тестирования. Определяет тип личности из 5 архетипов: **Лидер, Исполнитель, Творец, Организатор, Медиатор**.

Ключевые возможности:
- Адаптивный тест из 10+ вопросов с взвешенной оценкой ответов
- Визуальный профиль с радар-диаграммой очков по каждому архетипу
- Бейджи и рекомендации инициатив, соответствующих ДНК волонтёра
- API: `GET /dna/test`, `POST /dna/submit`, `GET /dna/my-profile`, `GET /dna/profile/:userId`
- Кэширование профилей в Redis (TTL настраивается через `DNA_CACHE_TTL`)

### Crisis Response System

Система экстренного реагирования для координации волонтёров в кризисных ситуациях в режиме реального времени.

Ключевые возможности:
- Интерактивная карта кризисов с фильтрацией по уровню серьёзности (LOW / MEDIUM / HIGH / CRITICAL)
- WebSocket-уведомления о новых кризисах через баннер в шапке сайта
- Одним кликом «Откликнуться» / «Отказаться» с мгновенным обновлением счётчика
- Создание кризисов организаторами с геолокацией и указанием нужного числа волонтёров
- API: `GET /crisis`, `GET /crisis/nearby`, `GET /crisis/:id`, `POST /crisis/:id/respond`, `POST /crisis`
- Настройка радиуса поиска через `CRISIS_SEARCH_RADIUS_KM`

### AI Mission Control

Kanban-доска для координации волонтёров на миссии с AI-генерацией задач и автоматическим деброфингом.

Ключевые возможности:
- Kanban с колонками TODO / IN_PROGRESS / DONE и drag-and-drop перемещением задач
- AI-генерация задач через ML-сервис с учётом ДНК-профилей волонтёров команды
- Автоматический деброфинг по завершении миссии: итоги, выводы, рекомендации
- Карта волонтёров с реальным временем и кластеризацией маркеров
- API: `GET /mission/:id`, `PATCH /mission/:id/tasks/:taskId`, `POST /mission/:id/debrief`

---

## Готовность функций для защиты

В текущей версии реализован основной функционал платформы VOLUNEX: роли, каталог инициатив, карта, заявки, кабинеты пользователей, администрирование, ML-сервис, Docker-стек и security-pass с cookie-only auth. Отдельные интеграции предусмотрены как расширение и требуют внешней настройки.

### Реализовано в текущей версии

| Область | Что можно показывать на защите |
|---------|--------------------------------|
| Роли и безопасность | Volunteer / organizer / admin / moderator; cookie-only JWT через HttpOnly cookies; HTTP-запросы с `credentials: "include"`; backend guards и role-based access |
| Docker full stack | `docker-compose.local-full.yml` поднимает frontend, backend, PostgreSQL, Redis и ML-сервис; `/health` проверяет `database`, `redis` и `ml` |
| Каталог инициатив | Список возможностей, фильтры, карточки, детальная страница, карта инициатив на MapLibre |
| Заявки | Подача заявки волонтёром, кабинет заявок, управление откликами со стороны организатора, waitlist при заполненных местах |
| Кабинет волонтёра | Dashboard, история участия, часы, сертификаты, достижения, календарь на `/volunteer/calendar` |
| Кабинет организатора | Создание и редактирование инициатив, список инициатив, заявки, inbox, команда организации, статистика |
| Админка и модерация | Пользователи, роли, статусы, модерация, audit log, analytics, A/B comparison, realtime analytics |
| Часы и сертификаты | Учёт часов, генерация PDF-сертификатов, публичная проверка сертификата на `/certificates/verify/:id` |
| ML и рекомендации | FastAPI ML-service, рекомендации, semantic search на `/search`, AI tag suggestions и rule-based/ML assistant без внешнего GPT API |
| Realtime | Socket.IO для чата, уведомлений и realtime analytics с cookie-auth |
| PWA и UX | Production build с Service Worker, offline page/banner, dark theme, i18n, responsive UI |
| QA | Frontend lint/build, backend build/tests, Playwright E2E smoke, npm audit и безопасный cleanup E2E-артефактов |

### Опциональные интеграции

| Интеграция | Статус и условия включения |
|------------|----------------------------|
| Email digest | Опциональная SMTP-интеграция: по умолчанию в demo stack выключена, без SMTP backend работает в safe no-op; включается через `EMAIL_NOTIFICATIONS_ENABLED=true`, `DIGEST_ENABLED=true`, `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` |
| ESG/reporting | Backend и UI feature-gated через `FEATURE_ESG` / `VITE_FEATURE_ESG`; по умолчанию выключено в demo stack |
| BERT / heavy ML modes | Базовый ML работает в full Docker; BERT и тяжёлые модели включаются отдельно и требуют дополнительных ресурсов |
| Sentiment analysis | Интеграция предусмотрена в ML/backend, но production-like режим зависит от отдельного включения модели |
| OG images | Реализованы для страниц возможностей через `/og-image/opportunity/:id`; генерация требует доступного Chromium/Puppeteer окружения |

### Планируемое развитие

| Направление | Что планируется |
|-------------|-----------------|
| Расширенная ESG-отчётность | Подготовить company onboarding, production-ready PDF/JSON exports и отдельный сценарий демонстрации |
| Production notifications | Довести email templates, retry policy и delivery monitoring до production-уровня |
| Расширенный AI/RAG | Усилить semantic search и assistant на реальных данных и включаемых моделях без завышенных claims |

---

## Стек (кратко)

| Часть | Технологии |
|-------|------------|
| Frontend | React 19, Vite, TypeScript, Tailwind 4, Framer Motion, Zustand, i18n, PWA |
| Backend | NestJS 11, Prisma, PostgreSQL, JWT + refresh, Socket.IO (чат + уведомления) |
| ML | Python 3.11, FastAPI, TF-IDF / BERT (rubert-tiny2), SVD (CF), гибридный рекомендатель |
| Инфраструктура | Docker, nginx, Redis (опционально), k6 (нагрузочные тесты) |
