# Мониторинг backend «Добро»

Документ описывает, что мониторить, формат health и логов, логирование 5xx, эндпоинты метрик и рекомендации по инструментам.

## Что мониторить

| Цель | Что смотреть | Зачем |
|------|--------------|-------|
| GET /health | HTTP 200 vs 503, поле `status` в теле | Доступность; 503 — приложение считает себя неработоспособным |
| 5xx | Количество или доля 5xx ответов | Сбои backend/БД/ML; алерт при росте |
| Время ответа | p95 латентности (например из /metrics) | Деградация UX или перегрузка |
| Процесс | Uptime, использование памяти | Падения, утечки |

## Формат ответа health

`GET /health` возвращает JSON:

- **status:** `ok` | `degraded` | `error`
- **timestamp:** ISO-строка
- **uptime:** число секунд с запуска процесса
- **version:** версия из package.json backend (например 0.0.0)
- **services:** объект с состоянием зависимостей:
  - **database:** `ok` | `error` (проверка через Prisma `SELECT 1`)
  - **redis:** `ok` | `error` | `disabled` (disabled, если REDIS_URL не задан)
  - **ml:** `ok` | `error` | `disabled` (disabled, если ML_SERVICE_URL не задан)

Поведение HTTP:

- **200** — при `status === 'ok'` или `status === 'degraded'`
- **503** — при `status === 'error'` (например БД недоступна)

Используйте этот ответ для проверок доступности и статуса зависимостей.

## Формат логов

Логи backend — **JSON по одной строке на запись**. Поля:

| Поле | Описание |
|------|----------|
| timestamp | ISO-строка времени события |
| level | log | error | warn | debug | verbose |
| context | Контекст (имя сервиса/класса) |
| message | Текстовое сообщение |
| requestId | ID запроса (из заголовка X-Request-Id или сгенерированный) |
| meta | Объект с доп. данными (для HTTP-запросов см. ниже) |

Для **каждого HTTP-запроса** (кроме /health, /metrics, /metrics/prometheus) middleware логирует одну запись при завершении с полями в **meta**:

- **method** — HTTP-метод
- **path** — путь без query
- **statusCode** — код ответа
- **duration** — длительность в мс
- **userId** — id пользователя (если авторизован)

Пример строки:

```json
{"timestamp":"2026-02-28T12:00:00.000Z","level":"log","context":"Request","message":"HTTP request","requestId":"abc-123","meta":{"method":"GET","path":"/opportunities","statusCode":200,"duration":45,"userId":"user-id"}}
```

## Логирование 5xx

При любом ответе с кодом ≥ 500 глобальный **HttpExceptionFilter** пишет отдельную error-запись с санитизированным телом запроса. Поля в логе:

- **timestamp**, **level** (error), **context** (HttpExceptionFilter)
- **path**, **method**, **statusCode**, **userId**
- **message** — текст ошибки
- **stack** — стек (если exception — Error)
- **body** — тело запроса после **санитизации**

Санитизация: значения полей, чьи имена (без учёта регистра) содержат одно из слов **password**, **newPassword**, **token**, **refreshToken**, **accessToken**, **secret**, подменяются на `[REDACTED]`. Вложенные объекты обрабатываются рекурсивно. Так в лог не попадают пароли и токены.

## Эндпоинты метрик

| Метод | Путь | Content-Type | Описание |
|-------|------|--------------|----------|
| GET | /metrics | application/json | Снимок метрик в JSON: uptimeSeconds, по каждому route — byStatus (счётчики по коду ответа), latencyMs (p50, p95, count). |
| GET | /metrics/prometheus | text/plain; charset=utf-8 | Текстовый формат Prometheus: volunex_uptime_seconds, volunex_http_requests_total{route, status}, volunex_http_latency_ms_p50/p95{route}. |

Запросы к /health, /metrics и /metrics/prometheus не логируются middleware и не попадают в счётчики латентности (по текущей реализации).

## Рекомендуемые инструменты

- **UptimeRobot** — HTTP-проверка GET /health каждые 5 мин, алерт при не-200 (или при `"status":"error"` в теле).
- **Sentry (free tier)** — трекинг ошибок; отправка 5xx и необработанных исключений для стеков и контекста.

Опционально: **Prometheus** + **Grafana** для сбора /metrics/prometheus и графиков p95, доли 5xx и т.д.

## UptimeRobot

1. Создать монитор: тип HTTP(s), URL `https://your-api-host/health`, интервал 5 минут.
2. Алертить при: HTTP status не 200 (или «не 2xx»). Опционально: keyword-монитор по `"status":"error"` в теле.
3. Указать контакты для алертов (email, Slack и т.д.).

## Агрегация логов (Datadog / CloudWatch)

- Логи — JSON lines (одна строка — один объект).
- **Docker:** `docker compose logs -f backend` или отправка stdout контейнера в агрегатор.
- **Datadog:** агент с Docker socket или файлом лога, парсинг JSON.
- **CloudWatch:** агент или FireLens для стрима логов; фильтр по полям level, requestId и т.д.

Полезные фильтры: `level = "error"`; по requestId для трассировки запроса; по context = "HttpExceptionFilter" или statusCode ≥ 500 для 5xx.

## Связанные документы

- [deploy/MONITORING.md](../deploy/MONITORING.md) — краткая версия того же руководства в папке deploy.
- [deploy/RUNBOOK-OBSERVABILITY.md](../deploy/RUNBOOK-OBSERVABILITY.md) — чеклист при инцидентах и наблюдаемость.
