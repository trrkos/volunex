#!/usr/bin/env python3
"""
Простой нагрузочный тест для раздела «Оценка» диплома.
Вызывает GET /opportunities и POST /hybrid-recommend (или /recommend) с заданным числом виртуальных пользователей и итераций.
Запуск:
  Backend: cd backend && npm run dev
  ML: cd ml-service && uvicorn app.main:app --port 8000
  python scripts/load_test_api.py
  API_BASE_URL=http://localhost:3001 ML_SERVICE_URL=http://localhost:8000 python scripts/load_test_api.py
"""

import os
import sys
import time
import json
import statistics
from concurrent.futures import ThreadPoolExecutor, as_completed
from urllib.request import urlopen, Request
from urllib.error import URLError, HTTPError

API_BASE_URL = os.environ.get("API_BASE_URL", "http://localhost:3001")
ML_SERVICE_URL = os.environ.get("ML_SERVICE_URL", "http://localhost:8000")
NUM_WORKERS = 5
REQUESTS_PER_WORKER = 4  # всего NUM_WORKERS * REQUESTS_PER_WORKER запросов

# Тело для POST /hybrid-recommend (минимальное)
HYBRID_BODY = {
    "volunteer": {"userId": "load-1", "city": "Москва", "categories": ["экология"], "skills": [], "bio": None},
    "opportunities": [
        {"id": "o1", "title": "Уборка парка", "description": "Субботник", "city": "Москва", "categories": ["экология"], "skills": []},
        {"id": "o2", "title": "Помощь детям", "description": "Дети", "city": "Москва", "categories": ["дети"], "skills": []},
    ],
    "interactions": [],
    "topN": 5,
}


def get_opportunities() -> float:
    """GET /opportunities?limit=20. Возвращает время в секундах или -1 при ошибке."""
    url = f"{API_BASE_URL.rstrip('/')}/opportunities?limit=20"
    start = time.perf_counter()
    try:
        with urlopen(Request(url), timeout=10) as resp:
            resp.read()
        return time.perf_counter() - start
    except Exception:
        return -1.0


def post_ml_recommend() -> float:
    """POST ML /recommend. Возвращает время в секундах или -1 при ошибке."""
    url = f"{ML_SERVICE_URL.rstrip('/')}/recommend"
    data = json.dumps({
        "volunteer": HYBRID_BODY["volunteer"],
        "opportunities": HYBRID_BODY["opportunities"],
        "topN": 5,
    }).encode("utf-8")
    start = time.perf_counter()
    try:
        with urlopen(Request(url, data=data, method="POST", headers={"Content-Type": "application/json"}), timeout=30) as resp:
            resp.read()
        return time.perf_counter() - start
    except Exception:
        return -1.0


def run_load(fn, name: str):
    times = []
    with ThreadPoolExecutor(max_workers=NUM_WORKERS) as ex:
        futures = [ex.submit(fn) for _ in range(NUM_WORKERS * REQUESTS_PER_WORKER)]
        for f in as_completed(futures):
            t = f.result()
            if t >= 0:
                times.append(t)
    if not times:
        print(f"{name}: все запросы неудачны")
        return
    times_ms = [t * 1000 for t in times]
    ok = len(times)
    total = NUM_WORKERS * REQUESTS_PER_WORKER
    print(f"{name}")
    print(f"  Успешно: {ok}/{total}")
    print(f"  Время (мс): среднее {statistics.mean(times_ms):.0f}, медиана {statistics.median(times_ms):.0f}, p95 {sorted(times_ms)[int(len(times_ms)*0.95)]:.0f}")
    print()


def main():
    print("=" * 50)
    print("Нагрузочный тест (дипломная работа)")
    print("Backend:", API_BASE_URL, "| ML:", ML_SERVICE_URL)
    print("Потоков:", NUM_WORKERS, "| Запросов на поток:", REQUESTS_PER_WORKER)
    print("=" * 50)
    run_load(get_opportunities, "GET /opportunities?limit=20")
    run_load(post_ml_recommend, "POST ML /recommend")
    print("Скопируйте вывод в раздел «Оценка» диплома (нагрузочное тестирование).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
