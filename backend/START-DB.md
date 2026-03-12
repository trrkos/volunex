# Запуск PostgreSQL для локальной разработки (Windows)

## Проблема

Seed падает с ошибкой: `Can't reach database server at localhost:5432`  
PostgreSQL 16 установлен, но служба не запущена.

---

## 1. Запуск службы PostgreSQL

В **PowerShell** (от имени администратора) или **cmd**:

```powershell
net start postgresql-x64-16
```

Если точное имя службы неизвестно, найдите его:

```powershell
Get-Service | Where-Object { $_.Name -like "*postgres*" }
```

Затем запустите найденную службу, например:

```powershell
net start postgresql-x64-15
```

---

## 2. Проверка, что PostgreSQL работает

**Вариант A — утилита pg_isready** (если в PATH):

```powershell
pg_isready -U volunex -h localhost -p 5432
```

Ожидаемый вывод: `localhost:5432 - accepting connections`

**Вариант B — через psql**:

```powershell
psql -U volunex -h localhost -p 5432 -d volunex -c "SELECT 1"
```

Успех — в консоли появится строка с `1`.

---

## 3. Миграции

Из каталога `backend`:

```powershell
cd backend
npx prisma migrate deploy
```

---

## 4. Seed (наполнение БД тестовыми данными)

```powershell
cd backend
npx prisma db seed
```

Или через npm:

```powershell
cd backend
npm run seed
```

---

## Если используете Docker

PostgreSQL можно поднять контейнером (порт на хосте — 5433):

```powershell
cd volunex
docker compose up -d postgres
```

В `backend/.env` укажите:

```
DATABASE_URL=postgresql://volunex:volunex_secret@localhost:5433/volunex
```

Затем:

```powershell
cd backend
npx prisma migrate deploy
npm run seed
```
