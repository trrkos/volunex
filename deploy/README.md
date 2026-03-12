# Деплой добро.tech на сервер (Docker)

На сервере (Ubuntu с Docker) выполни по шагам.

## 1. Установка Docker Compose (если ещё нет)

```bash
sudo apt update
sudo apt install -y docker.io docker-compose-plugin
sudo systemctl enable docker --now
sudo usermod -aG docker $USER
# выйти и зайти по SSH снова, чтобы группа применилась
```

## 2. Клонирование репозитория

Если код в Git (GitHub/GitLab):

```bash
cd /opt   # или другую папку
sudo git clone https://... твой-репо ... volunex
cd volunex
```

Если кода в Git нет — залей папку проекта на сервер (scp/rsync) в каталог, например `/opt/volunex`.

## 3. Файл с секретами (.env)

В корне проекта (рядом с `docker-compose.yml`) создай файл `.env`:

```bash
nano .env
```

Содержимое (подставь свои значения):

```env
POSTGRES_PASSWORD=придумай_надёжный_пароль_бд
JWT_ACCESS_SECRET=длинная_случайная_строка_минимум_32_символа
JWT_REFRESH_SECRET=другая_длинная_случайная_строка_32_символа
CORS_ORIGIN=https://dobro.tech
FRONTEND_URL=https://dobro.tech
```

Сохрани (Ctrl+O, Enter, Ctrl+X). Не коммить `.env` в Git.

Для реальной отправки писем сброса пароля задайте в `.env`: `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM` (и при необходимости `SMTP_USER`/`SMTP_PASS`). Без SMTP ссылка для сброса выводится в лог бэкенда.

**Redis (опционально):** при задании `REDIS_URL` бэкенд использует Redis для хранения refresh-токенов и для хранилища throttler (rate limit). Без Redis используются in-memory реализации.

**Переменные для прода:** обязательные — `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGIN`, `FRONTEND_URL`. Опционально: `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_PUBLIC_BASE` (загрузка файлов); `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM`, `SMTP_USER`, `SMTP_PASS` (письма сброса пароля); `FEATURE_ESG=true` (экспорт по компаниям; на фронте для выбора компании в экспорте задать `VITE_FEATURE_ESG=true`); `ML_SERVICE_URL` (рекомендации/ранжирование); `REDIS_URL`; `WHITELIST_ENABLED`, `WHITELIST_EMAILS`.

- Файл `.env` должен лежать **в той же папке**, что и `docker-compose.yml` (например `/opt/volunex/.env`).
- Строки без пробелов вокруг `=`: `CORS_ORIGIN=http://45.66.118.144`.
- Если менял `.env` — перезапусти контейнеры: `docker compose down && docker compose up -d`.
- Проверить, что бэкенд подхватил переменные:  
  `docker compose exec backend env | grep -E "CORS_ORIGIN|FRONTEND_URL"` — должны быть твои адреса, иначе запросы с сайта заблокирует CORS.

## 4. Запуск

```bash
sudo docker compose up -d --build
```

Первый запуск соберёт образы и поднимет Postgres, backend и nginx (фронт). Backend сам выполнит `prisma migrate deploy`.

## 5. Сид (тестовый админ, по желанию)

```bash
sudo docker compose exec backend npx prisma db seed
```

После этого будет пользователь admin@volunex.local / admin123 (если в seed так задано).

## 6. Обновление на сервере (после изменений в коде)

Когда ты что-то поменял в репозитории и запушил в Git, на сервере нужно подтянуть код и пересобрать контейнеры:

```bash
cd /opt/volunex   # или путь, куда клонирован проект
git pull origin main
sudo docker compose up -d --build
```

- `git pull` — скачивает последние коммиты с GitHub.
- `docker compose up -d --build` — пересобирает образы (в т.ч. фронт с новым `dist/`) и перезапускает контейнеры.

Проверка, что фронт обновился: открой сайт в браузере, в консоли (F12) должны быть логи вида `React starting`, `i18n loaded` и т.д. (если включена диагностика).

## 7. Проверка

- Сайт: `http://IP_СЕРВЕРА` (порт 80).
- После настройки SSL — `https://dobro.tech`.

Логи:

```bash
sudo docker compose logs -f
```

Остановка:

```bash
sudo docker compose down
```

## 8. SSL (HTTPS)

После того как убедишься, что по HTTP всё открывается, поставь certbot и получи сертификат для dobro.tech:

```bash
sudo apt install -y certbot
sudo certbot certonly --standalone -d dobro.tech
```

Дальше настрой nginx в контейнере или на хосте на использование сертификатов (или проброс 443 в контейнер с уже настроенным SSL).
