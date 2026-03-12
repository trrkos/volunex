# Volunex (добро.tech)

Платформа для волонтёров и организаций: поиск возможностей, учёт часов, сертификаты, модерация, верификация организаций.

## Стек

- **Фронт:** React (Vite), TypeScript, Tailwind
- **Бэкенд:** NestJS, Prisma, PostgreSQL
- **Деплой:** Docker, nginx

## Локальный запуск

**Нужно:** Node.js 20+, PostgreSQL (или Docker).

1. Установить зависимости:
   ```bash
   npm install
   cd backend && npm install && cd ..
   ```
2. В `backend/` скопировать `.env.example` в `.env`, заполнить `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`.
3. Миграции: `cd backend && npx prisma migrate deploy && cd ..`
4. Запуск:
   - бэкенд: `cd backend && npm run start:dev`
   - фронт: из корня `npm run dev`

Подробнее по деплою на сервер — [deploy/README.md](deploy/README.md).

**Картинки (аватарки, фоны, обложки):** статику кладите в папку `public/` — в коде используйте пути от корня (`/images/hero.jpg`). Аватарки и картинки вакансий в БД хранятся как URL (можно указать `/avatars/photo.jpg` для файлов из `public/` или URL от S3). Подробнее — [docs/ASSETS.md](docs/ASSETS.md).
