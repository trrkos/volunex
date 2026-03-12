#!/usr/bin/env python3
"""
Скрипт оценки алгоритмов рекомендаций для дипломной работы.
Вызывает ML-сервис (recommend, hybrid-recommend), замеряет время ответа,
опционально считает простую метрику «релевантность» (совпадение города/категории).
Запуск: ML сервис должен быть поднят (cd ml-service && uvicorn app.main:app --port 8000).
  python scripts/evaluate_recommendations.py
  ML_SERVICE_URL=http://localhost:8000 python scripts/evaluate_recommendations.py
Для сравнения TF-IDF vs BERT: запустите скрипт дважды — сначала с USE_BERT=false, затем с USE_BERT=true в ml-service.
"""

import os
import sys
import time
import json
from urllib.request import urlopen, Request
from urllib.error import URLError, HTTPError

ML_SERVICE_URL = os.environ.get("ML_SERVICE_URL", "http://localhost:8000")
NUM_RUNS = 5  # число прогонов для усреднения времени


def make_request(path: str, body: dict) -> tuple[dict, float]:
    url = f"{ML_SERVICE_URL.rstrip('/')}{path}"
    data = json.dumps(body).encode("utf-8")
    req = Request(url, data=data, method="POST", headers={"Content-Type": "application/json"})
    start = time.perf_counter()
    try:
        with urlopen(req, timeout=30) as resp:
            result = json.loads(resp.read().decode())
        elapsed = time.perf_counter() - start
        return result, elapsed
    except (URLError, HTTPError) as e:
        elapsed = time.perf_counter() - start
        raise RuntimeError(f"Request failed: {e}") from e


# Тестовые данные: волонтёр и список возможностей
VOLUNTEER = {
    "userId": "eval-vol-1",
    "city": "Москва",
    "categories": ["экология", "дети"],
    "skills": ["организация", "обучение"],
    "bio": "Хочу помогать в экологических проектах и с детьми.",
}

OPPORTUNITIES = [
    {
        "id": "opp-1",
        "title": "Уборка парка",
        "description": "Субботник в парке, сбор мусора, экология.",
        "city": "Москва",
        "categories": ["экология"],
        "skills": [],
    },
    {
        "id": "opp-2",
        "title": "Помощь в детском доме",
        "description": "Занятия с детьми, творчество.",
        "city": "Москва",
        "categories": ["дети"],
        "skills": ["обучение"],
    },
    {
        "id": "opp-3",
        "title": "Раздача еды нуждающимся",
        "description": "Социальная помощь, волонтёры на кухне.",
        "city": "Санкт-Петербург",
        "categories": ["социальное"],
        "skills": [],
    },
    {
        "id": "opp-4",
        "title": "Экологический фестиваль",
        "description": "Организация фестиваля, экология, просвещение.",
        "city": "Москва",
        "categories": ["экология", "образование"],
        "skills": ["организация"],
    },
    {
        "id": "opp-5",
        "title": "Репетиторство для школьников",
        "description": "Помощь с уроками детям из многодетных семей.",
        "city": "Москва",
        "categories": ["дети", "образование"],
        "skills": ["обучение"],
    },
    {
        "id": "opp-6",
        "title": "Забег в пользу приюта",
        "description": "Благотворительный забег, животные.",
        "city": "Казань",
        "categories": ["животные", "спорт"],
        "skills": [],
    },
    {
        "id": "opp-7",
        "title": "Озеленение двора",
        "description": "Посадка деревьев и кустарников во дворе.",
        "city": "Москва",
        "categories": ["экология"],
        "skills": [],
    },
    {
        "id": "opp-8",
        "title": "Мастер-класс для детей",
        "description": "Творческий мастер-класс в детском центре.",
        "city": "Москва",
        "categories": ["дети", "искусство"],
        "skills": ["организация", "обучение"],
    },
]

INTERACTIONS = [
    {"userId": "eval-vol-1", "opportunityId": "opp-1", "weight": 1.0},
    {"userId": "eval-vol-1", "opportunityId": "opp-2", "weight": 2.0},
    {"userId": "other-user", "opportunityId": "opp-4", "weight": 2.0},
    {"userId": "other-user", "opportunityId": "opp-5", "weight": 2.0},
]


def relevance_top_k(recs: list, k: int, volunteer: dict, opportunities: list) -> float:
    """
    Доля «релевантных» в топ-k. Релевантно = совпадение города ИЛИ пересечение категорий.
    """
    opp_by_id = {o["id"]: o for o in opportunities}
    vol_city = (volunteer.get("city") or "").lower()
    vol_cats = set((c or "").lower() for c in volunteer.get("categories") or [])
    relevant = 0
    for item in recs[:k]:
        opp_id = item.get("opportunityId") or item.get("opportunityId")
        if not opp_id:
            continue
        opp = opp_by_id.get(opp_id)
        if not opp:
            continue
        city_ok = vol_city and (opp.get("city") or "").lower() == vol_city
        opp_cats = set((c or "").lower() for c in opp.get("categories") or [])
        cat_ok = bool(vol_cats & opp_cats)
        if city_ok or cat_ok:
            relevant += 1
    return relevant / k if k else 0.0


def run_evaluation():
    print("=" * 60)
    print("Оценка алгоритмов рекомендаций (дипломная работа)")
    print("ML_SERVICE_URL =", ML_SERVICE_URL)
    print("Число прогонов для усреднения времени:", NUM_RUNS)
    print("=" * 60)

    # Проверка доступности
    try:
        req_recommend = {"volunteer": VOLUNTEER, "opportunities": OPPORTUNITIES, "topN": 5}
        req_hybrid = {
            "volunteer": VOLUNTEER,
            "opportunities": OPPORTUNITIES,
            "interactions": INTERACTIONS,
            "topN": 5,
        }
    except Exception as e:
        print("Error building request:", e)
        sys.exit(1)

    results = []

    # --- POST /recommend (текстовое сходство: TF-IDF или BERT) ---
    times_recommend = []
    last_response = None
    for _ in range(NUM_RUNS):
        try:
            resp, elapsed = make_request("/recommend", req_recommend)
            times_recommend.append(elapsed)
            last_response = resp
        except Exception as e:
            print("ERROR /recommend:", e)
            break
    if times_recommend and last_response:
        recs = last_response.get("recommendations", [])
        rel = relevance_top_k(recs, 5, VOLUNTEER, OPPORTUNITIES)
        avg_time = sum(times_recommend) / len(times_recommend) * 1000
        results.append(("POST /recommend (текст: TF-IDF или BERT)", avg_time, len(recs), rel))

    # --- POST /hybrid-recommend ---
    times_hybrid = []
    last_hybrid = None
    for _ in range(NUM_RUNS):
        try:
            resp, elapsed = make_request("/hybrid-recommend", req_hybrid)
            times_hybrid.append(elapsed)
            last_hybrid = resp
        except Exception as e:
            print("ERROR /hybrid-recommend:", e)
            break
    if times_hybrid and last_hybrid:
        recs = last_hybrid.get("recommendations", [])
        rel = relevance_top_k(recs, 5, VOLUNTEER, OPPORTUNITIES)
        avg_time = sum(times_hybrid) / len(times_hybrid) * 1000
        algo = last_hybrid.get("algorithmUsed", "?")
        results.append((f"POST /hybrid-recommend ({algo})", avg_time, len(recs), rel))

    # --- Вывод таблицы ---
    print()
    print("Результаты (среднее время по {} прогонам)".format(NUM_RUNS))
    print("-" * 60)
    print(f"{'Эндпоинт':<45} {'Время (мс)':>10} {'Топ-5':>6} {'Rel@5':>8}")
    print("-" * 60)
    for name, t_ms, n, rel in results:
        print(f"{name:<45} {t_ms:>10.1f} {n:>6} {rel:>8.2f}")
    print("-" * 60)
    print("Rel@5 = доля релевантных в топ-5 (город или категория совпадают с профилем)")
    print()
    print("Для сравнения TF-IDF и BERT: запустите ML с USE_BERT=false, затем с USE_BERT=true,")
    print("и выполните скрипт дважды. Вставьте обе таблицы в раздел «Оценка» диплома.")
    return 0


if __name__ == "__main__":
    sys.exit(run_evaluation())
