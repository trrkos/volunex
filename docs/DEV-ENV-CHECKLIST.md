# Чеклист окружения разработчика (Добро)

Используйте как список того, что должно быть установлено и какие команды прогнать.

## Автоустановка (Windows)

В репозитории есть скрипт `scripts/install-dev-tools.ps1`: создаёт каталог логов **`D:\Dev\Dobro-setup`** (если диска **D:** нет — использует `C:\Dev\Dobro-setup`). При наличии **winget** ставит Node.js LTS, Python 3.11, k6 и настраивает `SSL_CERT_FILE` через **certifi** (удобно для загрузки моделей Hugging Face). Сами программы winget обычно ставит в `Program Files` (часто на C:) — это нормально.

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned -Force
cd <путь-к-клону>\scripts
.\install-dev-tools.ps1
```

Перезапустите терминал после выполнения. Права администратора могут понадобиться только для winget.

## Обязательное ПО

| Компонент | Версия (ориентир) | Зачем |
|-----------|-------------------|--------|
| **Node.js** | 20+ LTS | фронтенд, backend (npm) |
| **npm** | идёт с Node | зависимости |
| **Python** | 3.11 | ML-сервис, `experiments/` |
| **PostgreSQL** | 14+ | БД backend (Prisma) |

## Опционально

| Компонент | Зачем |
|-----------|--------|
| **Redis** | throttling / кэш (если включено в `.env`) |
| **Docker + Docker Compose** | поднять всё одной командой |
| **k6** | нагрузочные тесты в `load-tests/` (отдельная установка) |
| **Playwright browsers** | E2E: после `npm install` выполнить `npx playwright install` |

## Установка зависимостей проекта

```bash
# Корень (Vite + React)
cd volunex
npm install

# Backend
cd backend
npm install
npx prisma generate

# ML-сервис (лучше venv)
cd ../ml-service
python -m venv venv
# Windows: при таймаутах PyPI используйте скрипт (длинный timeout + зеркало при сбое):
.\install-deps.ps1
# или вручную:
# .\venv\Scripts\pip install --default-timeout=300 --retries=15 --trusted-host pypi.org --trusted-host files.pythonhosted.org -r requirements.txt
```

## Проверка сборок и тестов (локально)

```bash
# Фронтенд
cd volunex
npm run build
npm run test:run
npm run lint

# Backend
cd backend
npm run build
npm test
npm run lint

# ML
cd ml-service
pytest -q

# Офлайн-эксперимент (нужны sklearn/numpy — входят в requirements ML)
cd ..
python experiments/generate_dataset.py
python experiments/evaluate.py
```

## k6 (нагрузка)

Не входит в npm. Установка: [k6.io/docs/getting-started/installation](https://k6.io/docs/getting-started/installation/).

```bash
k6 run load-tests/smoke.js
```

## Известные проблемы Windows

### SSL / Hugging Face (BERT, sentiment)

Если в логах: `Could not find a suitable TLS CA certificate bundle` и путь указывает на **PostgreSQL** `ssl\certs\ca-bundle.crt` — переменная окружения `SSL_CERT_FILE` или `REQUESTS_CA_BUNDLE` задана неверно.

**Решение:** сбросить для сессии или указать рабочий bundle, например:

```powershell
Remove-Item Env:SSL_CERT_FILE -ErrorAction SilentlyContinue
# или путь к certifi:
# $env:SSL_CERT_FILE = (python -c "import certifi; print(certifi.where())")
```

### Кодировка консоли Python

Скрипты `experiments/` выводят только ASCII в критичных `print`, файлы результатов — UTF-8.

## Переменные `.env`

Скопируйте примеры из `docs/DEPLOYMENT.md` или `.env.example` (если есть): `DATABASE_URL`, `JWT_SECRET`, `VITE_API_BASE_URL`, `ML_SERVICE_URL`, опционально SMTP и `TELEGRAM_BOT_TOKEN`.
