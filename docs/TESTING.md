# Тестирование

Документ описывает все тесты в проекте: сводная таблица, как запускать каждый тип, что покрыто, что нет, и стратегию моков в ML.

## Сводная таблица

| Тип | Инструмент | Количество | Расположение | Статус |
|-----|------------|------------|--------------|--------|
| Backend unit | Jest | 24 | backend/src/modules/auth/, applications/, export/, files/ | ✅ |
| ML unit | pytest | 29 | ml-service/tests/ | ✅ |
| Frontend unit | Vitest | 2 (geo) | tests/ | ✅ |
| E2E | Playwright | 5 сценариев | e2e/ | ✅ (исправлено) |

## Как запускать

| Тип | Команда |
|-----|---------|
| Backend unit | `cd backend && npm run test` |
| ML unit | `cd ml-service && python -m pytest tests/ -v` |
| Frontend unit | `npm run test` (watch) или `npm run test:run` (один прогон) |
| E2E | `npm run test:e2e` (нужны запущенные backend и frontend или настроенный baseURL) |

## Что покрыто

### Auth (backend)

- Регистрация: создание пользователя с хешем пароля, выдача токенов.
- Конфликт при повторной регистрации с тем же email.
- Логин: успех при верных учётных данных; ошибка при неверном пароле; Forbidden при статусе SUSPENDED/DELETED.
- Refresh: новая пара токенов при валидном refresh; Unauthorized при отсутствии токена в БД или при null refreshTokenHash; Forbidden при SUSPENDED.
- Сброс пароля: завершение без ошибки при успешной отправке (stub mailer).

### Applications (backend)

- Создание заявки со статусом PENDING.
- Conflict при повторном отклике (дубликат).
- NotFound при несуществующей возможности.
- updateStatus: разрешён отмене со стороны волонтёра (REJECTED); Forbidden если пользователь не заявитель; разрешён смене на APPROVED со стороны организатора; Forbidden если не организатор.

### Export (backend)

- Фильтрация по companyId при экспорте заявок и часов; отсутствие фильтра по волонтёру при отсутствии companyId.

### Files (backend)

- Presigned URL: при не настроенном S3 — s3Configured: false и uploadUrl about:blank; при настроенном S3 — s3Configured: true и реальный URL.

### ML (pytest)

- Sentiment: пустой ввод, один отзыв с текстом/только рейтинг, отсутствующие поля, негативный текст; агрегат по возможности (пустой, один положительный/негативный, смешанные, топ эмоций).
- Recommender: пустой список возможностей, один элемент, city boost, пустой профиль волонтёра, опциональные поля, top_n.
- CF: пустые взаимодействия, пользователь не в матрице, мало пользователей, минимальная матрица, один кандидат, исключение уже просмотренных, n_factors.
- Hybrid: пустые возможности, без/с CF-взаимодействиями, один элемент, отсутствующие поля, кастомные веса.

## Что не покрыто (известные пробелы)

- RPC-контроллер: множество `any` типов, типизация отложена (см. [backend/LINT-WARNINGS.md](../backend/LINT-WARNINGS.md)). Рекомендация — вводить типы при правках.
- Часть модулей backend без unit-тестов (opportunities, conversations, reviews, admin и др.).
- Frontend: кроме geo-тестов остальные компоненты и store не покрыты автотестами.
- E2E: покрыты сценарии auth, guest-catalog, volunteer-apply, organizer-create, organizer-list; не все сценарии могут быть стабильны без поднятого окружения.

## Mock-стратегия в ML (conftest.py)

В `ml-service/tests/conftest.py` задана autouse-фикстура **mock_bert_unavailable**: она подменяет `app.bert_embedder.is_available` на `False`, чтобы в тестах использовался путь TF-IDF без загрузки BERT (без torch/transformers). Это ускоряет прогон и не требует GPU/сети.
