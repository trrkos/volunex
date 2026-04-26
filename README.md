# Добро (Dobro)

**Добро** — платформа для волонтёрства: волонтёры ищут возможности (мероприятия, удалённые, долгосрочные), откликаются и ведут учёт часов; организаторы создают возможности и управляют заявками; админы и модераторы управляют пользователями и настройками. Всё в одном SPA с бэкендом и отдельным ML-сервисом для рекомендаций и анализа тональности.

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

## Major Features (v2.0)

### 🧬 Volunteer DNA System

Система психологического профилирования волонтёров на основе тестирования. Определяет тип личности из 5 архетипов: **Лидер, Исполнитель, Творец, Организатор, Медиатор**.

Ключевые возможности:
- Адаптивный тест из 10+ вопросов с взвешенной оценкой ответов
- Визуальный профиль с радар-диаграммой очков по каждому архетипу
- Бейджи и рекомендации инициатив, соответствующих ДНК волонтёра
- API: `GET /dna/test`, `POST /dna/submit`, `GET /dna/my-profile`, `GET /dna/profile/:userId`
- Кэширование профилей в Redis (TTL настраивается через `DNA_CACHE_TTL`)

### 🚨 Crisis Response System

Система экстренного реагирования для координации волонтёров в кризисных ситуациях в режиме реального времени.

Ключевые возможности:
- Интерактивная карта кризисов с фильтрацией по уровню серьёзности (LOW / MEDIUM / HIGH / CRITICAL)
- WebSocket-уведомления о новых кризисах через баннер в шапке сайта
- Одним кликом «Откликнуться» / «Отказаться» с мгновенным обновлением счётчика
- Создание кризисов организаторами с геолокацией и указанием нужного числа волонтёров
- API: `GET /crisis`, `GET /crisis/nearby`, `GET /crisis/:id`, `POST /crisis/:id/respond`, `POST /crisis`
- Настройка радиуса поиска через `CRISIS_SEARCH_RADIUS_KM`

### 🎯 AI Mission Control

Kanban-доска для координации волонтёров на миссии с AI-генерацией задач и автоматическим деброфингом.

Ключевые возможности:
- Kanban с колонками TODO / IN_PROGRESS / DONE и drag-and-drop перемещением задач
- AI-генерация задач через ML-сервис с учётом ДНК-профилей волонтёров команды
- Автоматический деброфинг по завершении миссии: итоги, выводы, рекомендации
- Карта волонтёров с реальным временем и кластеризацией маркеров
- API: `GET /mission/:id`, `PATCH /mission/:id/tasks/:taskId`, `POST /mission/:id/debrief`

---

## Полный список функций

| # | Функция | Описание |
|---|---------|----------|
| 1 | **A/B-тестирование** | Эксперименты над порядком карточек и CTA; сбор кликов и конверсий; отчёты в /admin/ab-test |
| 2 | **AI-ассистент (чат-бот)** | Встроенный чат с GPT-подобным бэкендом; история сессии; RAG-поиск по базе возможностей |
| 3 | **Email-дайджест** | Еженедельная рассылка подходящих возможностей; NestJS-планировщик + Nodemailer |
| 4 | **Карта волонтёрского пути** | Страница /volunteer/journey: хронология участий, граф роста часов и значков |
| 5 | **OG-изображения** | Динамический /og-image/:type/:id на бэкенде; meta-теги og:image на всех страницах |
| 6 | **Мастер онбординга** | Пошаговый визард при первом входе: интересы, город, навыки, предпочтения уведомлений |
| 7 | **Прогноз активности** | ML-модуль /predictions: вероятность завершения и оттока волонтёра по истории заявок |
| 8 | **Аналитика в реальном времени** | WebSocket-стрим событий для админ-панели; Zustand-слайс realtimeAnalyticsSlice |
| 9 | **Навыки и эндорсменты** | Профиль навыков волонтёра; подтверждения от организаторов; фильтр возможностей по навыкам |
| 10 | **Telegram Mini App** | Мини-приложение в Telegram; вебхук бота; авторизация через Telegram Login Widget |
| 11 | **ESG-отчётность** | Модуль для корпоративных клиентов: сводка часов сотрудников-волонтёров; экспорт PDF/JSON |
| 12 | **Стрики** | Подсчёт дней/недель подряд; виджет StreakWidget на дашборде; бонусные XP за серии |
| 13 | **PDF-сертификаты** | Генерация PDF-сертификата волонтёрских часов на бэкенде; скачивание из /hours |
| 14 | **Telegram-уведомления** | Отправка уведомлений о заявках и событиях через Telegram-бота (TELEGRAM_BOT_TOKEN) |
| 15 | **Семантический поиск** | NLU-разбор запроса + RAG-поиск по ml-сервису; умный поиск на /search |
| 16 | **AI-предложение тегов** | Автоматические теги для возможностей через ml-сервис; панель TagSuggestionPanel |
| 17 | **Проверка сертификатов** | Публичная страница /certificate/:id для верификации QR-сертификата без входа |
| 18 | **Офлайн-режим (PWA)** | Service Worker + offlineSlice; баннер OfflineBanner; страница /offline.html |
| 19 | **Тёмная тема** | Полная тёмная тема через CSS-переменные + Tailwind dark:; переключатель в навигации |
| 20 | **Группы волонтёров** | Создание команд с invite-кодом; коллективные заявки от лица группы; страница /groups |
| 21 | **Маркетплейс навыков** | SkillOffer — волонтёр предлагает компетенцию; SkillRequest — организация ищет специалиста; /marketplace |
| 22 | **Менторство** | Пары ментор–менти; подбор наставника по навыкам и ДНК-профилю; страница /mentorship |
| 23 | **Челленджи** | Временны́е цели с прогрессом и бейджами; таблица участников; страница /challenges |
| 24 | **Очередь ожидания (Waitlist)** | Автоматический перевод в WAITLISTED при заполнении мест; позиция в очереди и уведомление |
| 25 | **Истории организаций** | Публикация историй успеха; лайки и просмотры; страница /stories |
| 26 | **Календарь** | Личный календарь принятых заявок; проверка конфликтов перед подачей; страница /calendar |
| 27 | **AI-расписание** | ML-модуль /scheduling: оптимальный день и время для мероприятия на основе исторических данных |
| 28 | **Анализ тональности** | Sentiment RoBERTa-анализ отзывов; метки и аспекты в аналитике организатора (USE_SENTIMENT_MODEL) |

---

## Стек (кратко)

| Часть | Технологии |
|-------|------------|
| Frontend | React 19, Vite, TypeScript, Tailwind 4, Framer Motion, Zustand, i18n, PWA |
| Backend | NestJS 11, Prisma, PostgreSQL, JWT + refresh, Socket.IO (чат + уведомления) |
| ML | Python 3.11, FastAPI, TF-IDF / BERT (rubert-tiny2), SVD (CF), гибридный рекомендатель |
| Инфраструктура | Docker, nginx, Redis (опционально), k6 (нагрузочные тесты) |
