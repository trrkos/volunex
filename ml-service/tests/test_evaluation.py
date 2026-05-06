from __future__ import annotations

import pytest

from app.evaluation import (
    catalog_coverage,
    cold_start_users,
    evaluate_ranking,
    mrr_at_k,
    ndcg_at_k,
    precision_at_k,
    recall_at_k,
    temporal_split,
)
from scripts import evaluate_recommendations as eval_script
from scripts.generate_synthetic_eval_data import generate_dataset


def test_precision_at_k_counts_hits_over_k():
    assert precision_at_k(["a", "b", "c"], {"b", "d"}, 2) == 0.5


def test_recall_at_k_counts_hits_over_ground_truth():
    assert recall_at_k(["a", "b", "c"], {"b", "c", "d"}, 2) == pytest.approx(1 / 3)


def test_ndcg_at_k_accounts_for_position():
    late_hit = ndcg_at_k(["x", "a"], {"a"}, 2)
    early_hit = ndcg_at_k(["a", "x"], {"a"}, 2)
    assert late_hit == pytest.approx(1 / 1.5849625, abs=1e-5)
    assert early_hit > late_hit


def test_mrr_at_k_returns_reciprocal_rank():
    assert mrr_at_k(["x", "y", "a"], {"a"}, 5) == pytest.approx(1 / 3)


def test_catalog_coverage_counts_unique_recommended_items():
    recommendations = {"u1": ["a", "b"], "u2": ["b", "c"]}
    assert catalog_coverage(recommendations, {"a", "b", "c", "d"}, 2) == pytest.approx(0.75)


def test_temporal_split_has_no_train_test_leakage():
    applications = [
        {"id": "a1", "user_id": "u1", "opportunity_id": "o1", "applied_at": "2026-01-01T00:00:00+00:00"},
        {"id": "a2", "user_id": "u1", "opportunity_id": "o2", "applied_at": "2026-01-20T00:00:00+00:00"},
        {"id": "a3", "user_id": "u2", "opportunity_id": "o3", "applied_at": "2026-01-10T00:00:00+00:00"},
    ]

    train, test = temporal_split(applications, test_days=7)

    train_ids = {item["id"] for item in train}
    test_ids = {item["id"] for item in test}
    assert train_ids.isdisjoint(test_ids)
    assert test_ids == {"a2"}


def test_temporal_split_leave_last_out_fallback_without_timestamps():
    applications = [
        {"id": "a1", "user_id": "u1", "opportunity_id": "o1"},
        {"id": "a2", "user_id": "u1", "opportunity_id": "o2"},
        {"id": "a3", "user_id": "u2", "opportunity_id": "o3"},
        {"id": "a4", "user_id": "u2", "opportunity_id": "o4"},
    ]

    train, test = temporal_split(applications, test_days=14)

    assert {item["id"] for item in test} == {"a2", "a4"}
    assert {item["id"] for item in train} == {"a1", "a3"}


def test_evaluate_ranking_skips_empty_ground_truth():
    result = evaluate_ranking(
        {"u1": ["a"], "u2": ["b"]},
        {"u1": {"a"}, "u2": set()},
        {"a", "b"},
    )

    assert result["evaluated_users"] == 1
    assert result["skipped_users"] == 1
    assert result["precision@5"] == pytest.approx(0.2)


def test_empty_recommendations_do_not_break_metrics():
    result = evaluate_ranking({"u1": []}, {"u1": {"a"}}, {"a", "b"})

    assert result["evaluated_users"] == 1
    assert result["precision@10"] == 0.0
    assert result["recall@10"] == 0.0
    assert result["ndcg@10"] == 0.0
    assert result["mrr@10"] == 0.0


def test_cold_start_users_are_less_than_three_train_interactions():
    train = [
        {"user_id": "u1", "opportunity_id": "o1"},
        {"user_id": "u1", "opportunity_id": "o2"},
        {"user_id": "u2", "opportunity_id": "o1"},
        {"user_id": "u2", "opportunity_id": "o2"},
        {"user_id": "u2", "opportunity_id": "o3"},
    ]

    assert cold_start_users(train, threshold=3, all_user_ids=["u1", "u2", "u3"]) == {"u1", "u3"}


def test_synthetic_generation_is_deterministic_and_has_default_counts():
    first = generate_dataset(seed=42, users_count=500, opportunities_count=200, interactions_count=5000)
    second = generate_dataset(seed=42, users_count=500, opportunities_count=200, interactions_count=5000)

    assert first == second
    assert len(first["users"]) == 500
    assert len(first["opportunities"]) == 200
    assert len(first["applications"]) == 5000


def test_production_hybrid_legacy_and_lightfm_variants_are_distinct(monkeypatch):
    seen_engines = []

    def fake_score_production_hybrid(context, user_ids, top_n, embedding_bundle, cf_engine=None):
        seen_engines.append(cf_engine)
        return {"u1": ["o1"]}, None

    monkeypatch.setattr(
        eval_script,
        "_score_production_hybrid",
        fake_score_production_hybrid,
    )
    context = {
        "source": "synthetic",
        "ground_truth": {"u1": {"o1"}},
        "opportunities": {"o1": {}},
        "cold_users": set(),
    }

    legacy = eval_script._evaluate_variant(
        "production_hybrid_legacy",
        context,
        top_n=10,
        embedding_bundle=(None, None, [], [], None),
        rerank_user_limit=0,
        embedding_latency_ms=0.0,
    )
    lightfm = eval_script._evaluate_variant(
        "production_hybrid_lightfm",
        context,
        top_n=10,
        embedding_bundle=(None, None, [], [], None),
        rerank_user_limit=0,
        embedding_latency_ms=0.0,
    )

    assert seen_engines == ["legacy", "lightfm"]
    assert legacy["variant"] == "production_hybrid_legacy"
    assert lightfm["variant"] == "production_hybrid_lightfm"


def test_fixed_subset_uses_same_users_for_legacy_and_lightfm(monkeypatch):
    calls = []

    def fake_evaluate_variant(
        variant,
        context,
        top_n,
        embedding_bundle,
        rerank_user_limit,
        embedding_latency_ms,
        fixed_user_ids=None,
        status_override=None,
        details_override=None,
    ):
        calls.append((variant, list(fixed_user_ids or [])))
        return {
            "variant": variant,
            "source": context["source"],
            "status": status_override,
            "details": details_override,
            "metrics": {"evaluated_users": len(fixed_user_ids or [])},
            "cold_metrics": {},
            "avg_latency_ms": 0.0,
            "users": len(fixed_user_ids or []),
        }

    monkeypatch.setattr(eval_script, "_evaluate_variant", fake_evaluate_variant)
    context = {
        "source": "synthetic",
        "ground_truth": {"u2": {"o2"}, "u1": {"o1"}, "u3": {"o3"}},
        "opportunities": {"o1": {}, "o2": {}, "o3": {}},
    }

    subset = eval_script._evaluate_fixed_subset(
        ["production_hybrid_legacy", "production_hybrid_lightfm"],
        context,
        top_n=10,
        embedding_bundle=(None, None, [], [], None),
        embedding_latency_ms=0.0,
        subset_size=2,
    )

    assert subset is not None
    assert calls == [
        ("production_hybrid_legacy", ["u1", "u2"]),
        ("production_hybrid_lightfm", ["u1", "u2"]),
    ]
