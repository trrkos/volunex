# Документация «Добро» — оглавление

Продукт в интерфейсе — **Добро** (англ. **Dobro**). В коде и сидах по-прежнему встречаются технические имена с подстрокой `volunex` (например `volunteer@volunex.local`, путь `volunex/` в примерах) — их не меняют, чтобы не ломать тесты и деплой.

Вся актуальная документация разбита по темам. Для общего обзора начни с корневого [README.md](../README.md) и [ARCHITECTURE.md](ARCHITECTURE.md).

## Обзор и архитектура

| Файл | Содержание |
|------|------------|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Схема системы, зачем 3 сервиса, REST vs RPC, Zustand, пагинация, JWT, гибрид ML, статус RPC |
| [CHANGES.md](CHANGES.md) | Недавние изменения: store, баги, безопасность, тесты, инфраструктура |

## Frontend

| Файл | Содержание |
|------|------------|
| [FRONTEND.md](FRONTEND.md) | Стек, роутинг, Zustand-слайсы, API (mock/http), ключевые страницы, бандлы, i18n, ошибки API, SEO |
| [COMPONENTS.md](COMPONENTS.md) | Полный список страниц и UI-компонентов (страницы, ui/, map/, reviews/, admin/) |
| [I18N.md](I18N.md) | Локализация: locales, ключи, ошибки API |

## Backend и API

| Файл | Содержание |
|------|------------|
| [BACKEND.md](BACKEND.md) | NestJS: модули, REST-эндпоинты, auth flow, guards, валидация, WebSocket, S3, безопасность, Swagger |
| [RPC-LEGACY.md](RPC-LEGACY.md) | RPC (deprecated): полная таблица методов, body, ответ, соответствие REST |
| [WEBSOCKET.md](WEBSOCKET.md) | WebSocket: чат (/chat) и уведомления (/notifications) — события, комнаты, форматы |

## База данных

| Файл | Содержание |
|------|------------|
| [DATABASE.md](DATABASE.md) | PostgreSQL + Prisma: модели, enum'ы, ограничения, миграции, seed, строка подключения |

## ML-сервис

| Файл | Содержание |
|------|------------|
| [ML-SERVICE.md](ML-SERVICE.md) | Эндпоинты, алгоритмы (TF-IDF, BERT, CF, гибрид, sentiment), веса, деградация, запуск, тесты |

## Бейджи и уведомления

| Файл | Содержание |
|------|------------|
| [BADGES-NOTIFICATIONS.md](BADGES-NOTIFICATIONS.md) | Когда начисляются бейджи, когда создаются уведомления, API, real-time |

## Тестирование

| Файл | Содержание |
|------|------------|
| [TESTING.md](TESTING.md) | Сводка тестов (Jest, pytest, Vitest, Playwright), как запускать, что покрыто, пробелы |
| [E2E.md](E2E.md) | E2E-сценарии Playwright: описание каждого сценария, тестовые пользователи |

## Деплой и мониторинг

| Файл | Содержание |
|------|------------|
| [DEPLOYMENT.md](DEPLOYMENT.md) | Требования, пошаговая установка, переменные окружения, Docker, production-чеклист, Windows |
| [MONITORING.md](MONITORING.md) | Health, формат логов, 5xx, метрики (/metrics, /metrics/prometheus), инструменты |

## Прочее

| Файл | Содержание |
|------|------------|
| [FULL-SYSTEM-DOCUMENTATION.md](FULL-SYSTEM-DOCUMENTATION.md) | Единый большой документ (исходная полная системная документация) |
| [SEO-MIGRATION.md](SEO-MIGRATION.md) | Переход на BrowserRouter и улучшение SEO |
| [ASSETS.md](ASSETS.md) | Статика и картинки (public/, аватарки, обложки) |
