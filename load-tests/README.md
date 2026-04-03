# Нагрузочное тестирование — Добро (API)

Два k6-скрипта: smoke-тест (1 VU, 30 сек) и load-тест (до 50 VU, 6 мин).

## Установка k6

```bash
# Windows (Chocolatey)
choco install k6

# macOS
brew install k6

# Linux
sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg \
  --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" \
  | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update && sudo apt-get install k6
```

## Перед запуском

Убедитесь, что backend запущен:
```bash
cd backend && npm run start:dev
```

Задайте тестового пользователя через env-переменные (или оставьте дефолтные):
```bash
$env:TEST_EMAIL = "volunteer@test.com"
$env:TEST_PASSWORD = "password123"
$env:BASE_URL = "http://localhost:4000"
```

## Запуск smoke-теста

```bash
k6 run load-tests/smoke.js
```

Проверяет, что:
- `GET /health` возвращает 200 с uptime
- `GET /opportunities` возвращает список
- `POST /auth/login` выдаёт токен
- `GET /users/me` и `GET /notifications` работают с токеном

Пороги:
- `http_req_failed < 1%`
- `http_req_duration p95 < 2000 мс`

## Запуск нагрузочного теста

```bash
k6 run load-tests/load.js

# С сохранением результатов в JSON
k6 run --out json=load-tests/results.json load-tests/load.js
```

Стратегия нагрузки:
| Фаза | Длительность | VU |
|---|---|---|
| Разгон | 1 мин | 0 → 10 |
| Устойчивая нагрузка | 3 мин | 30 |
| Пиковая нагрузка | 1 мин | 50 |
| Завершение | 1 мин | 50 → 0 |

Тестируемые сценарии:
- Просмотр каталога (100% VU)
- Профиль + уведомления (авторизованные)
- Поиск по смыслу `/opportunities/search` (каждый 3-й VU)
- Health check (каждый 5-й VU)

Пороги:
- `http_req_failed < 5%`
- `http_req_duration p95 < 3000 мс`
- `login p95 < 2000 мс`
- `opportunities_list p95 < 1500 мс`

## Результаты

После нагрузочного теста создаётся `load-tests/summary.json`:
```json
{
  "timestamp": "...",
  "thresholds_passed": true,
  "http_req_failed_rate": 0.002,
  "http_req_duration_p95": 850,
  "http_req_duration_p50": 210,
  "total_requests": 14200
}
```
