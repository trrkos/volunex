"""
Verify ML service endpoints using FastAPI TestClient (no server needed).
Run from ml-service: python verify_endpoints.py
"""
import sys
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)
errors = []

# 1. GET /algorithms
print("1. GET /algorithms ...", end=" ")
try:
    r = client.get("/algorithms")
    assert r.status_code == 200, r.status_code
    data = r.json()
    assert "algorithms" in data and len(data["algorithms"]) >= 3
    print("OK")
except Exception as e:
    errors.append(f"/algorithms: {e}")
    print("FAIL", e)

# 2. GET /model-info
print("2. GET /model-info ...", end=" ")
try:
    r = client.get("/model-info")
    assert r.status_code == 200
    data = r.json()
    assert data.get("version") == "3.0.0" and "hybrid" in str(data.get("algorithms", {}))
    print("OK")
except Exception as e:
    errors.append(f"/model-info: {e}")
    print("FAIL", e)

# 3. POST /cf-recommend
print("3. POST /cf-recommend ...", end=" ")
try:
    payload = {
        "targetUserId": "user-1",
        "interactions": [
            {"userId": "user-1", "opportunityId": "opp-1", "weight": 1.0},
            {"userId": "user-1", "opportunityId": "opp-2", "weight": 1.0},
            {"userId": "user-2", "opportunityId": "opp-1", "weight": 2.0},
            {"userId": "user-2", "opportunityId": "opp-3", "weight": 1.0},
            {"userId": "user-3", "opportunityId": "opp-1", "weight": 1.0},
            {"userId": "user-3", "opportunityId": "opp-3", "weight": 2.0},
            {"userId": "user-4", "opportunityId": "opp-2", "weight": 1.0},
            {"userId": "user-4", "opportunityId": "opp-3", "weight": 1.0},
            {"userId": "user-5", "opportunityId": "opp-1", "weight": 1.0},
            {"userId": "user-5", "opportunityId": "opp-4", "weight": 2.0},
        ],
        "opportunityIds": ["opp-3", "opp-4", "opp-5"],
        "topN": 5,
    }
    r = client.post("/cf-recommend", json=payload)
    assert r.status_code == 200
    data = r.json()
    assert "scores" in data and "modelInfo" in data
    scores = data["scores"]
    assert len(scores) <= 5
    # opp-3, opp-4 should score higher than opp-5 (similar users)
    print("OK", f"({len(scores)} scores)")
except Exception as e:
    errors.append(f"/cf-recommend: {e}")
    print("FAIL", e)

# 4. POST /hybrid-recommend (no interactions -> BERT + rules)
print("4. POST /hybrid-recommend (0 interactions) ...", end=" ")
try:
    payload = {
        "volunteer": {
            "userId": "user-1",
            "city": "Москва",
            "categories": ["экология"],
            "skills": [],
            "bio": "люблю природу",
        },
        "opportunities": [
            {
                "id": "opp-1",
                "title": "Уборка парка",
                "description": "Экологическая акция",
                "city": "Москва",
                "categories": ["экология"],
                "skills": [],
            }
        ],
        "interactions": [],
        "topN": 5,
    }
    r = client.post("/hybrid-recommend", json=payload)
    assert r.status_code == 200
    data = r.json()
    assert "recommendations" in data and "algorithmUsed" in data
    assert data.get("cfAvailable") is False
    recs = data["recommendations"]
    assert len(recs) >= 1
    assert recs[0]["algorithm"] in ("bert_only", "rules_only", "hybrid")
    print("OK", f"algorithmUsed={data['algorithmUsed']}")
except Exception as e:
    errors.append(f"/hybrid-recommend: {e}")
    print("FAIL", e)

# 5. POST /recommend (existing endpoint)
print("5. POST /recommend (existing) ...", end=" ")
try:
    r = client.post(
        "/recommend",
        json={
            "volunteer": {"userId": "u1", "city": "Moscow", "categories": ["eco"], "skills": [], "bio": "test"},
            "opportunities": [{"id": "o1", "title": "T", "description": "D", "city": "Moscow", "categories": ["eco"], "skills": []}],
            "topN": 10,
        },
    )
    assert r.status_code == 200
    assert "recommendations" in r.json()
    print("OK")
except Exception as e:
    errors.append(f"/recommend: {e}")
    print("FAIL", e)

# 6. POST /match (existing endpoint)
print("6. POST /match (existing) ...", end=" ")
try:
    r = client.post(
        "/match",
        json={
            "opportunity": {"id": "o1", "title": "T", "description": "D", "city": "Moscow", "categories": [], "skills": []},
            "candidates": [{"applicationId": "a1", "userId": "u1", "city": "Moscow", "categories": [], "skills": [], "bio": "b"}],
        },
    )
    assert r.status_code == 200
    assert "matches" in r.json()
    print("OK")
except Exception as e:
    errors.append(f"/match: {e}")
    print("FAIL", e)

print()
if errors:
    print("FAILED:", len(errors))
    for e in errors:
        print("  -", e)
    sys.exit(1)
print("All 6 checks passed.")
sys.exit(0)
