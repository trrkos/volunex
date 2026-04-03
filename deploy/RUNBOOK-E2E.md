# E2E тесты (Playwright)

Учётные данные в таблице ниже — из seed (`*.volunex.local`); продукт в UI — «Добро».

## Запуск

1. **Локально (рекомендуется):** подними бэкенд и фронт вручную, затем запусти тесты.

   ```bash
   # Терминал 1: бэкенд
   cd backend && npm run start:dev

   # Терминал 2: фронт
   cd .. && npm run dev

   # Терминал 3: e2e (по умолчанию подключается к http://localhost:5173)
   npm run test:e2e
   ```

   Если фронт на другом порту или хосте:

   ```bash
   PLAYWRIGHT_BASE_URL=http://localhost:4173 npm run test:e2e
   ```

2. **С автозапуском фронта:** Playwright может сам запустить `npm run dev` и ждать готовности (см. `playwright.config.ts`, опция `webServer`). Бэкенд при этом должен быть уже запущен.

   ```bash
   cd backend && npm run start:dev
   # В другом терминале:
   cd .. && npm run test:e2e
   ```

3. **UI-режим (отладка):**

   ```bash
   npm run test:e2e:ui
   ```

## Сценарии

- **guest-catalog:** гость открывает лендинг → переходит в каталог → открывает одну возможность.
- **volunteer-apply:** логин тестовым волонтёром → каталог → открытие карточки → отклик (если доступно) → проверка «Мои заявки».
- **organizer-list:** логин организатором → переход в раздел организатора (org) → проверка, что дашборд/список виден.

## Тестовые пользователи (seed)

Из `backend/prisma/seed.ts`:

| Роль      | Email                    | Пароль            |
|----------|---------------------------|-------------------|
| Волонтёр | volunteer@volunex.local   | VolunexVol2026!   |
| Организатор | organizer@volunex.local | VolunexOrg2026!   |
| Админ    | admin@volunex.local       | AdminVolunex2026! |

Перед e2e выполни сид, если БД пустая: `cd backend && npx prisma db seed`.

## HashRouter

Приложение использует `HashRouter`. Базовый URL для тестов: `http://localhost:5173/#` (или тот, что задан в `PLAYWRIGHT_BASE_URL`). Переход по ссылкам в приложении ведёт на `#/opportunities`, `#/login` и т.д.

## CI

В CI задай `CI=1`, чтобы отключить автозапуск dev-сервера и использовать уже поднятые сервисы. Запускай e2e после того, как фронт и бэкенд доступны.
