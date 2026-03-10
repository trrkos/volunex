# Runbook: Observability (логи и метрики)

Краткое руководство по диагностике проблем в production с помощью логов и метрик бэкенда Volunex.

## Логи

### Формат

Бэкенд пишет **структурированные логи в JSON** (одна строка — один объект):

- `timestamp` — ISO 8601
- `level` — `log`, `warn`, `error`, `debug`, `verbose`
- `context` — класс/модуль (например `AuthService`, `Bootstrap`)
- `message` — текст сообщения
- `requestId` — идентификатор запроса (есть только внутри HTTP-запроса; в bootstrap — отсутствует)
- `meta` — при необходимости дополнительные данные (объект или массив)

Пример:

```json
{"timestamp":"2025-02-28T12:00:00.000Z","level":"log","context":"OpportunitiesService","message":"List opportunities","requestId":"a1b2c3d4-e5f6-7890-abcd-ef1234567890"}
```

### Как смотреть логи

- **Docker:**  
  `docker compose logs -f backend`  
  Или только последние N строк:  
  `docker compose logs --tail=500 backend`

- **Поиск по requestId:**  
  Все строки одного запроса содержат один и тот же `requestId`. Можно фильтровать:
  ```bash
  docker compose logs backend | grep '"requestId":"a1b2c3d4-e5f6-7890-abcd-ef1234567890"'
  ```

- **Только ошибки:**  
  `docker compose logs backend | grep '"level":"error"'`

### Включение отладочных логов

- В production по умолчанию уровни `debug` и `verbose` не выводятся.
- Чтобы включить их, задайте переменную окружения:  
  `LOG_LEVEL=debug` (или `verbose`) в контейнере backend (в `docker-compose` или `.env`).  
  В коде бэкенда при необходимости можно доработать чтение `LOG_LEVEL` в `LoggerService`.

## Метрики

### Где взять

- **JSON (удобно для быстрой проверки):**  
  `GET http://localhost:3001/metrics`  
  (на сервере заменить на ваш хост/порт бэкенда; при проксировании nginx — при необходимости добавить location для `/metrics`.)

- **Prometheus:**  
  `GET http://localhost:3001/metrics/prometheus`  
  Формат текстовый, подходит для сбора Prometheus (scrape config).

### Что возвращается

- **uptimeSeconds** — время работы процесса в секундах.
- **requests** — по каждому маршруту:
  - **byStatus** — количество ответов по коду (200, 401, 404 и т.д.).
  - **latencyMs** — p50, p95 и количество замеров латентности в миллисекундах.

Эндпоинты `/metrics` и `/metrics/prometheus` сами **не учитываются** в метриках (не увеличивают счётчики запросов).

### Пример проверки

```bash
curl -s http://localhost:3001/metrics | jq .
```

Или без jq:  
`curl -s http://localhost:3001/metrics`

## Краткий чеклист при инциденте

1. **Ошибки в логах:**  
   `docker compose logs backend | grep '"level":"error"'`

2. **Конкретный запрос:**  
   Взять `requestId` из ответа/заголовка или из лога клиента (если фронт пробрасывает `x-request-id`), отфильтровать логи по этому `requestId`.

3. **Нагрузка и латентность:**  
   Открыть `/metrics`, посмотреть `requests` по нужному маршруту и кодам ответов, p50/p95.

4. **Жив ли процесс:**  
   По `uptimeSeconds` в `/metrics` или по логам (последняя запись).

5. **Включить отладку:**  
   При необходимости выставить `LOG_LEVEL=debug`, перезапустить backend и повторить сценарий.
