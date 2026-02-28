# Стек бекенда Volunex

Рекомендуемый стек под твой проект: один язык с фронтом, типы можно переиспользовать, простая настройка и деплой.

---

## Выбор стека

| Компонент   | Технология        | Зачем |
|-------------|-------------------|------|
| **Рантайм** | Node.js 20 LTS    | Один язык с фронтом (TypeScript), быстрый старт, огромная экосистема. |
| **Язык**    | TypeScript 5.x    | Типы из `api/contracts.ts` можно переиспользовать или синхронизировать. |
| **Фреймворк**| Express 4.x       | Простой, предсказуемый, много middleware (auth, CORS, валидация). |
| **БД**      | PostgreSQL 16     | Реляционная модель (пользователи, роли, заявки, организации, модерация). |
| **ORM**     | Prisma 5.x        | Миграции, типобезопасные запросы, удобная работа с моделями. |
| **Авторизация** | JWT (jsonwebtoken) | Токен в заголовке `Authorization` — уже заложено на фронте. |
| **Валидация**   | Zod              | Схемы запросов и типы из одной схемы. |
| **Переменные**  | dotenv           | `.env` для порта, DATABASE_URL, JWT_SECRET. |

Почему не Nest/Fastify/Go: Express + Prisma дают минимум магии и быстрый старт; при росте можно заменить слой HTTP или добавить очередь.

---

## Совместимость с ML и матчингом

Матчинг (волонтёр ↔ инициатива, организатор ↔ кандидат) планируется добавлять позже — на фронте уже есть мок в `utils/matching.ts` (score + reasonKey). Выбранный стек с ML совместим.

### Как это обычно делают

- **Обучение и тяжёлые модели** — почти всегда на **Python** (scikit-learn, PyTorch, рекомендации, эмбеддинги). В Node удобно только вызывать уже готовый сервис по HTTP.
- **Node-бекенд** остаётся оркестратором: отдаёт CRUD, авторизацию, API; для матчинга один раз дергает ML-сервис и отдаёт результат на фронт.

### Варианты интеграции

| Вариант | Описание |
|--------|----------|
| **Отдельный ML-сервис (Python)** | FastAPI/Flask на Python: принимает `userId`, `opportunityId` (или список), возвращает score и reason. Node вызывает его по HTTP (внутри сети или localhost). БД общая (PostgreSQL) — Python читает те же таблицы или получает фичи из Node. |
| **Общий PostgreSQL** | Все данные (пользователи, предпочтения `matching` в settings, инициативы, заявки, клики) уже в одной БД. Удобно для обучения пайплайнов и фич: дамп/выгрузка или прямой доступ из Python. |
| **Очередь задач (позже)** | Если матчинг тяжёлый (пересчёт рекомендаций по расписанию): Node кладёт задачу в Redis/RabbitMQ, воркер на Python забирает и пишет результат в БД или кэш. |

### Что заложить сейчас

- В **Prisma** хранить всё, что нужно для фичей: предпочтения пользователя (`categories`, `radiusKm`, `remoteOk` уже в типах), навыки, город, категории инициатив, история заявок. Тогда потом ML-пайплайн или сервис сможет читать данные без переделки схемы.
- Эндпоинт вида `GET /api/recommendations` или `POST /api/match` на Node-бекенде: пока можно вернуть правило/мок (как в `utils/matching.ts`), позже внутри вызывать Python-сервис и отдавать его ответ. Фронт уже ждёт score + reason — контракт не меняется.

Итого: Node + Express + PostgreSQL не мешают ML; матчинг добавляется отдельным сервисом (чаще всего Python), который Node вызывает по API. Данные в Postgres общие — это плюс для фичей и обучения.

---

## Что установить (система)

### 1. Node.js

- **Версия:** 20 LTS (рекомендуется) или 22 LTS.
- **Откуда:** https://nodejs.org/ — скачать установщик (Windows) или использовать nvm.

Проверка:
```bash
node -v   # v20.x.x или v22.x.x
npm -v    # 10.x или новее
```

### 2. PostgreSQL

- **Версия:** 16 или 17.
- **Варианты:**
  - **Установка локально:** https://www.postgresql.org/download/windows/ — установить сервер, запомнить пароль суперпользователя `postgres`.
  - **Docker (удобно):** см. раздел «Запуск PostgreSQL через Docker» ниже.

Проверка (если установлен локально):
```bash
psql -U postgres -c "SELECT version();"
```

### 3. Git (если ещё нет)

- https://git-scm.com/download/win

---

## Структура проекта бекенда

Рекомендуется завести отдельную папку рядом с фронтом или внутри репозитория:

```
volunex/
  package.json          # фронт (как сейчас)
  api/                  # контракты (общие с бекендом или копия)
  ...
  server/               # бекенд (новая папка)
    package.json
    tsconfig.json
    .env.example
    .env
    src/
      index.ts          # точка входа, Express app
      config.ts         # порт, JWT_SECRET, DATABASE_URL
      middleware/
        auth.ts         # проверка JWT, req.user
      routes/
        auth.ts         # POST /api/login, /api/register
        opportunities.ts
        applications.ts
        ...
      services/         # бизнес-логика (опционально)
      prisma/
        schema.prisma
    prisma/
      schema.prisma     # или здесь, если в server/prisma
```

Либо монорепо: `volunex/app` (фронт) и `volunex/server` (бекенд).

---

## Пошаговая установка бекенда

### Шаг 1: Папка и package.json

В корне репозитория (или там, где хочешь бекенд):

```bash
mkdir server
cd server
npm init -y
```

### Шаг 2: Зависимости

**Production:**

```bash
npm install express cors dotenv jsonwebtoken zod bcrypt
npm install @prisma/client
```

**Dev:**

```bash
npm install -D typescript @types/node @types/express @types/cors @types/jsonwebtoken @types/bcrypt
npm install -D prisma
npm install -D tsx
```

Версии (указать в `package.json` или ставить так):

| Пакет           | Версия  | Назначение |
|-----------------|---------|------------|
| express         | ^4.21   | HTTP-сервер |
| cors            | ^2.8    | CORS для фронта |
| dotenv          | ^16.4   | .env |
| jsonwebtoken    | ^9.0    | JWT |
| bcrypt          | ^5.1    | Хеш паролей |
| zod             | ^3.23   | Валидация |
| @prisma/client  | ^5.22   | Клиент БД |
| prisma          | ^5.22   | CLI, миграции |
| typescript      | ^5.6    | TS |
| tsx             | ^4.19   | Запуск TS без сборки |

Одной командой (скопировать целиком):

```bash
cd server
npm install express@^4.21 cors@^2.8 dotenv@^16.4 jsonwebtoken@^9.0 bcrypt@^5.1 zod@^3.23 @prisma/client@^5.22
npm install -D typescript@^5.6 @types/node@^22 @types/express@^4.17 @types/cors@^2.8 @types/jsonwebtoken@^9.0 @types/bcrypt@^5.0 prisma@^5.22 tsx@^4.19
```

### Шаг 3: TypeScript

Файл `server/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["src/**/*"]
}
```

### Шаг 4: Prisma

```bash
cd server
npx prisma init
```

Появится папка `prisma/` и файл `prisma/schema.prisma`. В нём задаёшь `datasource db` и модели (пользователи, возможности, заявки и т.д.) — это отдельный шаг проектирования.

Пример минимального `schema.prisma`:

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id        String   @id @default(cuid())
  email     String   @unique
  passwordHash String
  name      String
  role      String   // VOLUNTEER | ORGANIZER | MODERATOR | ADMIN
  status    String   @default("ACTIVE") // ACTIVE | SUSPENDED | DELETED
  avatar    String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  // ... остальные поля по типам из types.ts
}
```

### Шаг 5: Переменные окружения

Файл `server/.env.example`:

```env
PORT=3001
NODE_ENV=development
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/volunex"
JWT_SECRET=your-super-secret-key-min-32-chars
JWT_EXPIRES_IN=7d
```

Создать копию и подставить свои данные:

```bash
cp .env.example .env
# Отредактировать .env (пароль БД, JWT_SECRET)
```

Файл `server/.env` не коммитить (должен быть в `.gitignore`).

### Шаг 6: Скрипты в server/package.json

В `server/package.json` в секцию `"scripts"`:

```json
"scripts": {
  "dev": "tsx watch src/index.ts",
  "build": "tsc",
  "start": "node dist/index.js",
  "db:generate": "prisma generate",
  "db:migrate": "prisma migrate dev",
  "db:studio": "prisma studio"
}
```

### Шаг 7: Миграция и первый запуск

```bash
cd server
npx prisma migrate dev --name init
npm run dev
```

Сервер должен стартовать на `PORT` из `.env` (например, 3001). Дальше добавляешь маршруты (например, `POST /api/login`, `POST /api/register`) и подключаешь фронт через `VITE_API_BASE_URL=http://localhost:3001`.

---

## Запуск PostgreSQL через Docker

Если не хочешь ставить PostgreSQL в систему:

1. Установить Docker Desktop: https://www.docker.com/products/docker-desktop/

2. Запустить контейнер:

```bash
docker run -d --name volunex-pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=volunex -p 5432:5432 postgres:16-alpine
```

3. В `server/.env`:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/volunex"
```

4. Остановка/запуск контейнера:

```bash
docker stop volunex-pg
docker start volunex-pg
```

---

## Краткий чеклист

- [ ] Установлен Node.js 20+ и npm.
- [ ] Установлен PostgreSQL 16 (или запущен контейнер Docker).
- [ ] Создана папка `server/`, инициализирован `npm`, установлены пакеты.
- [ ] Настроен `tsconfig.json` и Prisma (`prisma init`).
- [ ] В `prisma/schema.prisma` задан `datasource` и минимум модель `User`.
- [ ] Создан `.env` из `.env.example`, указаны `DATABASE_URL` и `JWT_SECRET`.
- [ ] Выполнена миграция: `npx prisma migrate dev --name init`.
- [ ] Добавлен минимальный `src/index.ts` (Express, cors, один роут для проверки).
- [ ] Запуск: `npm run dev` в папке `server`.
- [ ] На фронте: `VITE_API_BASE_URL=http://localhost:3001` и `VITE_API_MODE=http` для запросов к бекенду.

Дальше: описать в Prisma все сущности по твоим типам (User, Opportunity, Application, Conversation, Org, ModerationReport и т.д.), реализовать `POST /api/login` и `POST /api/register` с JWT и подключить их в store на фронте.
