# Деплой и локальная установка

Документ описывает требования, пошаговую локальную установку, таблицу переменных окружения, Docker и чеклист для production.

## Требования

| Требование | Версия/примечание |
|------------|-------------------|
| Node.js | 20+ (LTS рекомендуется) |
| PostgreSQL | 16 (или совместимая) |
| Python | 3.11 (для ML-сервиса) |
| Docker | Опционально, для контейнеров и PostgreSQL |

## Локальная установка (пошагово)

1. **Клонировать и установить зависимости**
   ```bash
   git clone <repo> volunex && cd volunex
   npm install
   cd backend && npm install && cd ..
   cd ml-service && pip install -r requirements.txt && cd ..
   ```

2. **Настроить .env**
   - Backend: скопировать `backend/.env.example` в `backend/.env`. Обязательно задать: `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (не менее 32 символов). Остальные переменные — по необходимости (см. таблицу ниже).
   - Frontend: при необходимости в корне создать `.env` с `VITE_API_MODE=http` и `VITE_API_BASE_URL=http://localhost:3001`.
   - ML: при необходимости скопировать `ml-service/.env.example` в `ml-service/.env` (ALLOWED_ORIGIN, PORT, USE_BERT).

3. **Запустить PostgreSQL**
   - Локально: установить и запустить PostgreSQL 16, создать базу (например `volunex`) и указать её в `DATABASE_URL`.
   - На Windows: при ручной установке PostgreSQL см. официальную документацию или развёртывание через Docker. Отдельного файла `deploy/START-DB.md` в репозитории нет.

4. **Миграции и seed**
   ```bash
   cd backend && npx prisma migrate deploy && npx prisma db seed && cd ..
   ```

5. **Запустить backend**
   ```bash
   cd backend && npm run dev
   ```
   Сервер: http://localhost:3001. Health: http://localhost:3001/health.

6. **Запустить frontend** (в другом терминале)
   ```bash
   npm run dev
   ```
   Приложение: http://localhost:3000.

7. **Запустить ML-сервис** (в третьем терминале)
   ```bash
   cd ml-service && uvicorn app.main:app --reload --port 8000
   ```
   ML: http://localhost:8000. При первом запросе с BERT может потребоваться загрузка модели (интернет).

8. **Проверка**
   - Открыть http://localhost:3000 — лендинг и каталог.
   - Открыть http://localhost:3001/health — ответ с `status`, `services`.
   - Swagger: http://localhost:3001/api/docs.

## Переменные окружения

### Backend (backend/.env)

| Переменная | Обязательна | По умолчанию | Описание |
|------------|-------------|--------------|----------|
| DATABASE_URL | да | — | PostgreSQL: postgresql://user:password@host:5432/dbname |
| JWT_ACCESS_SECRET | да | — | Секрет для access JWT (мин. 32 символа) |
| JWT_REFRESH_SECRET | да | — | Секрет для refresh JWT (мин. 32 символа) |
| PORT | нет | 3001 | Порт HTTP-сервера |
| NODE_ENV | нет | development | production / development |
| CORS_ORIGIN | нет (в prod — да) | * | Разрешённый origin для CORS; в prod не использовать * |
| FRONTEND_URL | нет | http://localhost:3000 | URL фронта (ссылки сброса пароля и т.п.) |
| JWT_ACCESS_TTL | нет | 15m | Время жизни access-токена |
| JWT_REFRESH_TTL | нет | 7d | Время жизни refresh-токена |
| ML_SERVICE_URL | нет | — | URL ML-сервиса (рекомендации, sentiment); при отсутствии — отключено |
| REDIS_URL | нет | — | Redis (throttler, опционально refresh); при отсутствии — in-memory |
| THROTTLER_TTL | нет | 60000 | Окно throttler (мс) |
| THROTTLER_LIMIT | нет | 60 | Лимит запросов в окне (auth-маршруты: 5/60) |
| WHITELIST_ENABLED | нет | false | Ограничить вход/регистрацию по списку email |
| WHITELIST_EMAILS | нет | — | Список email через запятую |
| FEATURE_ESG | нет | false | Включить экспорт и фичи ESG |
| MAIL_FROM, SMTP_* | нет | — | SMTP для писем (сброс пароля); без настроек — заглушка, ссылка в консоль |
| S3_BUCKET, S3_REGION, S3_ACCESS_KEY, S3_SECRET_KEY, S3_PUBLIC_BASE | нет | — | S3 для загрузок; без настроек — presigned URL заглушка |

### Frontend (сборка: .env или VITE_* в CI)

| Переменная | Обязательна | По умолчанию | Описание |
|------------|-------------|--------------|----------|
| VITE_API_MODE | нет | mock | mock — данные из констант; http — запросы к backend |
| VITE_API_BASE_URL | при http | — | Базовый URL API (например http://localhost:3001) |

### ML (ml-service/.env)

| Переменная | Обязательна | По умолчанию | Описание |
|------------|-------------|--------------|----------|
| PORT | нет | 8000 | Порт приложения |
| ALLOWED_ORIGIN | нет | * | CORS origin |
| USE_BERT | нет | true | true — BERT (rubert-tiny2); false — только TF-IDF |

## Docker

- Примеры и описание сервисов — в корневом `docker-compose.yml` (если есть) и в [deploy/README.md](../deploy/README.md). Обычно: сервисы backend, frontend (сборка/nginx), ml-service, postgres, опционально redis.
- Переменные для контейнеров задаются через `.env` или `environment` в docker-compose; секреты не коммитить.

## Чеклист для production

- Установить **NODE_ENV=production** для backend.
- Задать **CORS_ORIGIN** явно (не `*`); при `*` backend пишет предупреждение в лог.
- Задать **сильные JWT_ACCESS_SECRET** и **JWT_REFRESH_SECRET** (минимум 32 символа, криптостойкая случайность).
- Применять миграции командой **npx prisma migrate deploy** (не `migrate dev`).
- Убедиться, что применена миграция **add_platform_settings_value** (настройки платформы и весов ML).
- HTTPS для фронта и API; корректные FRONTEND_URL и ML_SERVICE_URL.
- Резервное копирование БД и секретов по принятой в организации процедуре.

## Известные проблемы на Windows

- **Python / TLS:** при ошибках загрузки моделей (Hugging Face) или SSL при запросах из ML-сервиса см. [ml-service/install-windows.md](../ml-service/install-windows.md) (обновление сертификатов, настройка окружения).
- **PostgreSQL:** при установке PostgreSQL вручную убедиться, что сервис запущен и в `DATABASE_URL` указаны правильные host/port/user/password/database.
