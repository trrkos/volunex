# Офлайн-эксперимент: сравнение алгоритмов рекомендаций

Сравниваются три алгоритма рекомендаций (TF-IDF, BERT, Hybrid) на синтетическом датасете.

## Быстрый старт

```bash
cd d:\Kostya\Desktop\volunex

# 1. Активировать venv ML-сервиса (sklearn уже стоит)
cd ml-service
python -m venv venv && venv\Scripts\activate
pip install scikit-learn numpy

# 2. Сгенерировать данные
python experiments/generate_dataset.py

# 3. Запустить оценку
python experiments/evaluate.py
```

## Параметры генерации

| Параметр | Описание | По умолчанию |
|---|---|---|
| `--volunteers` | Количество волонтёров | 100 |
| `--opportunities` | Количество возможностей | 60 |
| `--seed` | Seed для воспроизводимости | 42 |
| `--out` | Директория для данных | experiments/data |

## Параметры оценки

| Параметр | Описание | По умолчанию |
|---|---|---|
| `--topk` | Значения K для метрик | 5 10 20 |
| `--data` | Директория с данными | experiments/data |
| `--out` | Директория для результатов | experiments/results |

## Метрики

- **Precision@K** — доля релевантных среди топ-K результатов
- **Recall@K** — доля найденных релевантных из всех
- **NDCG@K** — качество ранжирования с учётом позиции

Релевантность определяется ground-truth функцией: совпадение по городу (30%), категориям (40%) и навыкам (30%).

## Алгоритмы

| Алгоритм | Описание |
|---|---|
| TF-IDF | TF-IDF векторизация + косинусное сходство |
| BERT (rubert-tiny2) | Трансформер-эмбеддинги (если `USE_BERT=true`) |
| Hybrid | TF-IDF + правила (город/категории/навыки) |
| Rules-only | Только структурное совпадение |

## Результаты

После запуска создаются:
- `experiments/results/metrics.csv` — результаты всех алгоритмов по метрикам
- `experiments/results/metrics.json` — те же данные в JSON

## Структура данных

```
experiments/
  data/
    volunteers.json     ← профили волонтёров (id, city, categories, skills)
    opportunities.json  ← возможности (id, title, description, ...)
    interactions.json   ← симулированные взаимодействия (рейтинги)
    relevance.json      ← ground truth (релевантные пары)
  results/
    metrics.csv
    metrics.json
```
