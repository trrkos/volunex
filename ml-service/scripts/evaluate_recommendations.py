from __future__ import annotations

import argparse
import json
import os
import sys
import time
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from statistics import mean, pstdev
from typing import Any

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = ROOT.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.evaluation import cold_start_users, evaluate_ranking, temporal_split
from app.models import InteractionRecord, OpportunityItem, VolunteerProfile

DEFAULT_SYNTHETIC_PATH = ROOT / "evaluation_data" / "synthetic_eval.json"
RESULTS_DIR = ROOT / "evaluation_results"
SMALL_DATASET_WARNING = "Small real dataset; DB evaluation is indicative only and not statistically robust."
SMALL_EVAL_WARNING = "Small evaluation set; results are indicative, not statistically robust."
PRODUCTION_HYBRID_VARIANTS = {
    "production_hybrid",
    "production_hybrid_legacy",
    "production_hybrid_lightfm",
}
PRODUCTION_HYBRID_CF_ENGINE = {
    "production_hybrid_legacy": "legacy",
    "production_hybrid_lightfm": "lightfm",
}


def _item_id(application: dict[str, Any]) -> str:
    return str(application.get("opportunity_id") or application.get("opportunityId"))


def _user_id(application: dict[str, Any]) -> str:
    return str(application.get("user_id") or application.get("userId") or application.get("volunteer_id") or application.get("volunteerId"))


def _opportunity_text(opportunity: dict[str, Any]) -> str:
    parts: list[str] = [
        str(opportunity.get("title") or ""),
        str(opportunity.get("description") or ""),
        str(opportunity.get("category") or ""),
        str(opportunity.get("city") or opportunity.get("location") or ""),
    ]
    parts.extend(str(item) for item in opportunity.get("categories") or [])
    parts.extend(str(item) for item in opportunity.get("tags") or [])
    parts.extend(str(item) for item in opportunity.get("skills") or [])
    return " ".join(part for part in parts if part).lower().strip()


def _user_text(user: dict[str, Any], categories: list[str]) -> str:
    parts: list[str] = [
        str(user.get("city") or ""),
        str(user.get("bio") or ""),
    ]
    parts.extend(str(item) for item in categories)
    parts.extend(str(item) for item in user.get("skills") or [])
    return " ".join(part for part in parts if part).lower().strip()


def _load_synthetic(seed: int) -> dict[str, Any]:
    seed_path = DEFAULT_SYNTHETIC_PATH.with_name(f"synthetic_eval_seed{seed}.json")
    path = seed_path if seed_path.exists() else DEFAULT_SYNTHETIC_PATH
    if not path.exists():
        raise FileNotFoundError(
            f"Synthetic dataset not found at {path}. Run scripts/generate_synthetic_eval_data.py first."
        )
    return json.loads(path.read_text(encoding="utf-8"))


def _database_url() -> str:
    return os.getenv("DATABASE_URL") or os.getenv(
        "EVALUATION_DATABASE_URL",
        "postgresql://volunex:volunex_dev@localhost:5432/volunex",
    )


def _load_db() -> dict[str, Any]:
    try:
        import psycopg
        from psycopg.rows import dict_row
    except Exception as exc:
        raise RuntimeError(f"psycopg is required for --source db: {exc}") from exc

    with psycopg.connect(_database_url(), row_factory=dict_row) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, city, skills, bio, geo_lat::float AS lat, geo_lng::float AS lng
                FROM users
                WHERE status = 'ACTIVE'
                """
            )
            users = [dict(row) for row in cur.fetchall()]

            cur.execute(
                """
                SELECT id, title, description, location AS city, geo_lat::float AS lat,
                       geo_lng::float AS lng, category, tags, is_hidden, is_closed,
                       is_archived, is_draft
                FROM opportunities
                WHERE COALESCE(is_hidden, false) = false
                  AND COALESCE(is_closed, false) = false
                  AND COALESCE(is_archived, false) = false
                  AND COALESCE(is_draft, false) = false
                """
            )
            opportunities = []
            for row in cur.fetchall():
                item = dict(row)
                item["categories"] = [item["category"]] if item.get("category") else []
                item["skills"] = item.get("tags") or []
                opportunities.append(item)

            cur.execute(
                """
                SELECT id, volunteer_id AS user_id, volunteer_id AS "volunteerId",
                       opportunity_id AS opportunity_id, opportunity_id AS "opportunityId",
                       status, applied_date AS applied_at, applied_date AS "appliedDate",
                       created_at
                FROM applications
                """
            )
            applications = []
            for row in cur.fetchall():
                item = dict(row)
                status = item.get("status")
                item["weight"] = 2.0 if status in {"APPROVED", "COMPLETED"} else 1.0 if status == "PENDING" else 0.3
                applications.append(item)

    return {
        "metadata": {"source": "db"},
        "users": users,
        "opportunities": opportunities,
        "applications": applications,
    }


def _prepare_context(dataset: dict[str, Any], source: str, test_days: int) -> dict[str, Any]:
    users = {str(user["id"]): user for user in dataset.get("users", [])}
    opportunities = {str(item["id"]): item for item in dataset.get("opportunities", [])}
    applications = [application for application in dataset.get("applications", []) if _user_id(application) in users and _item_id(application) in opportunities]
    train, test = temporal_split(applications, test_days=test_days)

    train_by_user: dict[str, set[str]] = defaultdict(set)
    train_categories_by_user: dict[str, set[str]] = defaultdict(set)
    for application in train:
        user_id = _user_id(application)
        item_id = _item_id(application)
        train_by_user[user_id].add(item_id)
        for category in opportunities[item_id].get("categories") or []:
            train_categories_by_user[user_id].add(str(category))

    ground_truth: dict[str, set[str]] = defaultdict(set)
    for application in test:
        ground_truth[_user_id(application)].add(_item_id(application))

    profile_categories: dict[str, list[str]] = {}
    for user_id, user in users.items():
        if user.get("preferred_categories"):
            profile_categories[user_id] = [str(category) for category in user.get("preferred_categories") or []]
        else:
            profile_categories[user_id] = sorted(train_categories_by_user.get(user_id, set()))

    user_texts = {user_id: _user_text(user, profile_categories[user_id]) for user_id, user in users.items()}
    opportunity_texts = {item_id: _opportunity_text(item) for item_id, item in opportunities.items()}
    cold_users = cold_start_users(train, threshold=3, all_user_ids=ground_truth.keys())

    warnings: list[str] = []
    if source == "db" and (len(users) < 100 or len(opportunities) < 100 or len(applications) < 1000):
        warnings.append(SMALL_DATASET_WARNING)
    if len(ground_truth) < 50:
        warnings.append(SMALL_EVAL_WARNING)

    return {
        "source": source,
        "users": users,
        "opportunities": opportunities,
        "applications": applications,
        "train": train,
        "test": test,
        "train_by_user": train_by_user,
        "ground_truth": dict(ground_truth),
        "profile_categories": profile_categories,
        "user_texts": user_texts,
        "opportunity_texts": opportunity_texts,
        "cold_users": cold_users,
        "warnings": warnings,
        "counts": {
            "users": len(users),
            "opportunities": len(opportunities),
            "applications": len(applications),
            "train_interactions": len(train),
            "test_interactions": len(test),
            "test_users": len(ground_truth),
        },
    }


def _candidate_ids(context: dict[str, Any], user_id: str) -> list[str]:
    seen = context["train_by_user"].get(user_id, set())
    return [item_id for item_id in context["opportunities"].keys() if item_id not in seen]


def _score_tfidf(context: dict[str, Any], user_ids: list[str], top_n: int) -> dict[str, list[str]]:
    recommendations: dict[str, list[str]] = {}
    for user_id in user_ids:
        candidates = _candidate_ids(context, user_id)
        if not candidates:
            recommendations[user_id] = []
            continue
        query = context["user_texts"].get(user_id, "")
        docs = [context["opportunity_texts"][item_id] for item_id in candidates]
        try:
            matrix = TfidfVectorizer(min_df=1, ngram_range=(1, 2), sublinear_tf=True).fit_transform([query] + docs)
            scores = cosine_similarity(matrix[0], matrix[1:]).flatten()
        except ValueError:
            scores = np.zeros(len(candidates), dtype=np.float32)
        ranked_indices = np.argsort(scores)[::-1][:top_n]
        recommendations[user_id] = [candidates[index] for index in ranked_indices]
    return recommendations


def _embed_context(context: dict[str, Any]) -> tuple[np.ndarray | None, np.ndarray | None, list[str], list[str], str | None]:
    try:
        from app.embedder import Embedder
    except Exception as exc:
        return None, None, [], [], f"Embedder import failed: {exc}"

    user_ids = list(context["users"].keys())
    item_ids = list(context["opportunities"].keys())
    user_texts = [context["user_texts"].get(user_id, "") for user_id in user_ids]
    opportunity_texts = [context["opportunity_texts"].get(item_id, "") for item_id in item_ids]
    embedder = Embedder()
    user_matrix = embedder.embed_texts(user_texts, type="query")
    item_matrix = embedder.embed_texts(opportunity_texts, type="passage")
    if user_matrix is None or item_matrix is None:
        return None, None, user_ids, item_ids, "E5 embedder unavailable"
    return user_matrix, item_matrix, user_ids, item_ids, None


def _score_e5(
    context: dict[str, Any],
    user_ids: list[str],
    top_n: int,
    embedding_bundle: tuple[np.ndarray | None, np.ndarray | None, list[str], list[str], str | None],
) -> tuple[dict[str, list[str]], str | None]:
    user_matrix, item_matrix, embedded_user_ids, embedded_item_ids, error = embedding_bundle
    if error or user_matrix is None or item_matrix is None:
        return {}, error or "E5 embeddings unavailable"

    user_index = {user_id: index for index, user_id in enumerate(embedded_user_ids)}
    item_index = {item_id: index for index, item_id in enumerate(embedded_item_ids)}
    recommendations: dict[str, list[str]] = {}
    for user_id in user_ids:
        candidates = _candidate_ids(context, user_id)
        if not candidates:
            recommendations[user_id] = []
            continue
        candidate_indices = [item_index[item_id] for item_id in candidates]
        scores = np.clip(user_matrix[user_index[user_id]] @ item_matrix[candidate_indices].T, 0.0, 1.0)
        ranked_indices = np.argsort(scores)[::-1][:top_n]
        recommendations[user_id] = [candidates[index] for index in ranked_indices]
    return recommendations, None


def _score_e5_rerank(
    context: dict[str, Any],
    user_ids: list[str],
    top_n: int,
    embedding_bundle: tuple[np.ndarray | None, np.ndarray | None, list[str], list[str], str | None],
) -> tuple[dict[str, list[str]], str | None]:
    base_recommendations, error = _score_e5(context, user_ids, top_n=50, embedding_bundle=embedding_bundle)
    if error:
        return {}, error
    try:
        from app.reranker import Reranker
    except Exception as exc:
        return {}, f"Reranker import failed: {exc}"

    reranker = Reranker()
    recommendations: dict[str, list[str]] = {}
    for user_id in user_ids:
        candidate_ids = base_recommendations.get(user_id, [])
        candidates = [
            {
                "id": item_id,
                "text": context["opportunity_texts"].get(item_id, ""),
                "score": 0.0,
            }
            for item_id in candidate_ids
        ]
        reranked = reranker.rerank(context["user_texts"].get(user_id, ""), candidates, top_k=50)
        if reranked is None:
            return {}, "reranker_unavailable"
        recommendations[user_id] = [str(item["id"]) for item in reranked[:top_n]]
    return recommendations, None


def _to_opportunity_item(item: dict[str, Any], embedding: list[float] | None = None) -> OpportunityItem:
    return OpportunityItem(
        id=str(item["id"]),
        title=str(item.get("title") or ""),
        description=str(item.get("description") or ""),
        city=item.get("city") or item.get("location"),
        lat=item.get("lat"),
        lng=item.get("lng"),
        categories=[str(category) for category in item.get("categories") or []],
        skills=[str(skill) for skill in (item.get("skills") or item.get("tags") or [])],
        embedding=embedding,
    )


def _score_production_hybrid(
    context: dict[str, Any],
    user_ids: list[str],
    top_n: int,
    embedding_bundle: tuple[np.ndarray | None, np.ndarray | None, list[str], list[str], str | None],
    cf_engine: str | None = None,
) -> tuple[dict[str, list[str]], str | None]:
    try:
        from app.hybrid_recommender import hybrid_recommend
    except Exception as exc:
        return {}, f"hybrid_recommend import failed: {exc}"

    user_matrix, item_matrix, embedded_user_ids, embedded_item_ids, error = embedding_bundle
    user_embedding_map: dict[str, list[float]] = {}
    item_embedding_map: dict[str, list[float]] = {}
    if not error and user_matrix is not None and item_matrix is not None:
        user_embedding_map = {
            user_id: user_matrix[index].astype(float).tolist()
            for index, user_id in enumerate(embedded_user_ids)
        }
        item_embedding_map = {
            item_id: item_matrix[index].astype(float).tolist()
            for index, item_id in enumerate(embedded_item_ids)
        }

    interactions = [
        InteractionRecord(
            userId=_user_id(application),
            opportunityId=_item_id(application),
            weight=float(application.get("weight", 1.0)),
        )
        for application in context["train"]
    ]

    previous_cf_engine = os.environ.get("CF_ENGINE")
    if cf_engine:
        os.environ["CF_ENGINE"] = cf_engine

    try:
        recommendations: dict[str, list[str]] = {}
        for user_id in user_ids:
            user = context["users"][user_id]
            volunteer = VolunteerProfile(
                userId=user_id,
                city=user.get("city"),
                lat=user.get("lat"),
                lng=user.get("lng"),
                categories=context["profile_categories"].get(user_id, []),
                skills=[str(skill) for skill in user.get("skills") or []],
                bio=user.get("bio"),
                embedding=user_embedding_map.get(user_id),
            )
            opportunities = [
                _to_opportunity_item(
                    context["opportunities"][item_id],
                    embedding=item_embedding_map.get(item_id),
                )
                for item_id in _candidate_ids(context, user_id)
            ]
            results = hybrid_recommend(
                volunteer=volunteer,
                opportunities=opportunities,
                interactions=interactions,
                top_n=top_n,
            )
            recommendations[user_id] = [result.opportunityId for result in results]
        return recommendations, None
    finally:
        if cf_engine:
            if previous_cf_engine is None:
                os.environ.pop("CF_ENGINE", None)
            else:
                os.environ["CF_ENGINE"] = previous_cf_engine


def _metrics_for(
    recommendations: dict[str, list[str]],
    context: dict[str, Any],
    user_ids: list[str],
) -> tuple[dict[str, Any], dict[str, Any]]:
    gt = {user_id: context["ground_truth"].get(user_id, set()) for user_id in user_ids}
    main = evaluate_ranking(recommendations, gt, set(context["opportunities"].keys()), ks=[5, 10])
    cold_user_ids = [user_id for user_id in user_ids if user_id in context["cold_users"]]
    cold_gt = {user_id: context["ground_truth"].get(user_id, set()) for user_id in cold_user_ids}
    cold_recs = {user_id: recommendations.get(user_id, []) for user_id in cold_user_ids}
    cold = evaluate_ranking(cold_recs, cold_gt, set(context["opportunities"].keys()), ks=[5, 10])
    cold["cold_users"] = cold["evaluated_users"]
    return main, cold


def _evaluate_variant(
    variant: str,
    context: dict[str, Any],
    top_n: int,
    embedding_bundle: tuple[np.ndarray | None, np.ndarray | None, list[str], list[str], str | None],
    rerank_user_limit: int,
    embedding_latency_ms: float,
    fixed_user_ids: list[str] | None = None,
    status_override: str | None = None,
    details_override: str | None = None,
) -> dict[str, Any]:
    all_user_ids = fixed_user_ids or sorted(context["ground_truth"].keys())
    user_ids = all_user_ids
    status = "ok"
    details = ""
    if (
        fixed_user_ids is None
        and variant in {"e5_rerank", *PRODUCTION_HYBRID_VARIANTS}
        and rerank_user_limit > 0
        and len(user_ids) > rerank_user_limit
    ):
        user_ids = user_ids[:rerank_user_limit]
        status = "partial_rerank_subset"
        details = f"Reranker-involved variant evaluated on first {rerank_user_limit} test users for CPU runtime."
    if status_override is not None:
        status = status_override
    if details_override is not None:
        details = details_override

    started = time.perf_counter()
    error: str | None = None
    recommendations: dict[str, list[str]]
    if variant == "tfidf":
        recommendations = _score_tfidf(context, user_ids, top_n)
    elif variant == "e5":
        recommendations, error = _score_e5(context, user_ids, top_n, embedding_bundle)
    elif variant == "e5_rerank":
        recommendations, error = _score_e5_rerank(context, user_ids, top_n, embedding_bundle)
    elif variant in PRODUCTION_HYBRID_VARIANTS:
        recommendations, error = _score_production_hybrid(
            context,
            user_ids,
            top_n,
            embedding_bundle,
            cf_engine=PRODUCTION_HYBRID_CF_ENGINE.get(variant),
        )
    else:
        recommendations = {}
        error = f"Unknown variant: {variant}"
    elapsed_ms = (time.perf_counter() - started) * 1000
    if variant in {"e5", "e5_rerank"}:
        elapsed_ms += embedding_latency_ms

    if error:
        return {
            "variant": variant,
            "source": context["source"],
            "status": "failed" if "reranker" not in error else error,
            "details": error,
            "metrics": {},
            "cold_metrics": {},
            "avg_latency_ms": round(elapsed_ms / max(1, len(user_ids)), 3),
            "users": len(user_ids),
        }

    main, cold = _metrics_for(recommendations, context, user_ids)
    return {
        "variant": variant,
        "source": context["source"],
        "status": status,
        "details": details,
        "metrics": main,
        "cold_metrics": cold,
        "avg_latency_ms": round(elapsed_ms / max(1, len(user_ids)), 3),
        "users": main.get("evaluated_users", 0),
    }


def _evaluate_fixed_subset(
    variants: list[str],
    context: dict[str, Any],
    top_n: int,
    embedding_bundle: tuple[np.ndarray | None, np.ndarray | None, list[str], list[str], str | None],
    embedding_latency_ms: float,
    subset_size: int,
) -> dict[str, Any] | None:
    if context["source"] != "synthetic" or subset_size <= 0:
        return None
    user_ids = sorted(context["ground_truth"].keys())[:subset_size]
    if not user_ids:
        return None
    details = f"All variants evaluated on the same deterministic first {len(user_ids)} synthetic test users."
    results = [
        _evaluate_variant(
            variant=variant,
            context=context,
            top_n=top_n,
            embedding_bundle=embedding_bundle,
            rerank_user_limit=0,
            embedding_latency_ms=embedding_latency_ms,
            fixed_user_ids=user_ids,
            status_override="fixed_subset",
            details_override=details,
        )
        for variant in variants
    ]
    return {
        "name": "Synthetic fixed subset comparison",
        "subset_size": len(user_ids),
        "user_ids": user_ids,
        "details": details,
        "results": results,
    }


def _format_value(value: Any) -> str:
    if value is None:
        return "n/a"
    if isinstance(value, float):
        return f"{value:.4f}"
    return str(value)


def _markdown_table(headers: list[str], rows: list[list[Any]]) -> str:
    lines = [
        "| " + " | ".join(headers) + " |",
        "| " + " | ".join("---" for _ in headers) + " |",
    ]
    for row in rows:
        lines.append("| " + " | ".join(_format_value(value) for value in row) + " |")
    return "\n".join(lines)


def _main_table(results: list[dict[str, Any]]) -> str:
    rows = []
    for result in results:
        metrics = result.get("metrics", {})
        rows.append(
            [
                result["variant"],
                result["source"],
                result.get("users", metrics.get("evaluated_users", 0)),
                metrics.get("precision@5"),
                metrics.get("precision@10"),
                metrics.get("recall@10"),
                metrics.get("ndcg@10"),
                metrics.get("mrr@10"),
                metrics.get("coverage@10"),
                result.get("avg_latency_ms"),
                result.get("status"),
            ]
        )
    return _markdown_table(
        [
            "variant",
            "source",
            "users",
            "precision@5",
            "precision@10",
            "recall@10",
            "ndcg@10",
            "mrr@10",
            "coverage@10",
            "avg_latency_ms",
            "status",
        ],
        rows,
    )


def _cold_table(results: list[dict[str, Any]]) -> str:
    rows = []
    for result in results:
        metrics = result.get("cold_metrics", {})
        rows.append(
            [
                result["variant"],
                result["source"],
                metrics.get("cold_users", 0),
                metrics.get("precision@5"),
                metrics.get("precision@10"),
                metrics.get("recall@10"),
                metrics.get("ndcg@10"),
                metrics.get("mrr@10"),
                metrics.get("coverage@10"),
                result.get("status"),
            ]
        )
    return _markdown_table(
        [
            "variant",
            "source",
            "cold_users",
            "precision@5",
            "precision@10",
            "recall@10",
            "ndcg@10",
            "mrr@10",
            "coverage@10",
            "status",
        ],
        rows,
    )


def _subset_table(subset: dict[str, Any] | None) -> str | None:
    if not subset:
        return None
    return _main_table(subset.get("results", []))


def _summary_table(all_results: list[dict[str, Any]]) -> str | None:
    by_variant: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for result in all_results:
        by_variant[result["variant"]].append(result)
    rows = []
    for variant, results in by_variant.items():
        seeds = [str(result.get("seed")) for result in results if result.get("seed") is not None]
        if len(results) < 2:
            continue
        for metric in ("precision@5", "ndcg@10", "avg_latency_ms"):
            values = [
                result["avg_latency_ms"] if metric == "avg_latency_ms" else result.get("metrics", {}).get(metric)
                for result in results
            ]
            numeric = [float(value) for value in values if value is not None]
            if not numeric:
                continue
            rows.append([variant, metric, mean(numeric), pstdev(numeric), ",".join(seeds)])
    if not rows:
        return None
    return _markdown_table(["variant", "metric", "mean", "std", "seeds"], rows)


def _save_results(
    payload: dict[str, Any],
    main_table: str,
    cold_table: str,
    subset_table: str | None,
    summary_table: str | None,
) -> tuple[Path, Path]:
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    json_path = RESULTS_DIR / f"{timestamp}_recommendations.json"
    md_path = RESULTS_DIR / f"{timestamp}_recommendations.md"
    json_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2, default=str), encoding="utf-8")
    markdown = [
        "# Recommendation Evaluation",
        "",
        "## Warnings",
        "",
        *(f"- {warning}" for warning in payload.get("warnings", [])),
        "",
        "## Main Table",
        "",
        main_table,
        "",
        "## Cold-Start Table",
        "",
        cold_table,
    ]
    if subset_table:
        markdown.extend(["", "## Synthetic fixed subset comparison", "", subset_table])
    if summary_table:
        markdown.extend(["", "## Repeat Seed Summary", "", summary_table])
    md_path.write_text("\n".join(markdown) + "\n", encoding="utf-8")
    return json_path, md_path


def _run_for_seed(args: argparse.Namespace, seed: int) -> dict[str, Any]:
    if args.source == "synthetic":
        dataset = _load_synthetic(seed)
    else:
        dataset = _load_db()
    context = _prepare_context(dataset, args.source, args.test_days)
    variants = [variant.strip() for variant in args.variants.split(",") if variant.strip()]
    embedding_latency_ms = 0.0
    if any(variant in variants for variant in ("e5", "e5_rerank", *PRODUCTION_HYBRID_VARIANTS)):
        embedding_started = time.perf_counter()
        embedding_bundle = _embed_context(context)
        embedding_latency_ms = (time.perf_counter() - embedding_started) * 1000
    else:
        embedding_bundle = (None, None, [], [], None)
    results = [
        _evaluate_variant(
            variant=variant,
            context=context,
            top_n=10,
            embedding_bundle=embedding_bundle,
            rerank_user_limit=args.rerank_user_limit,
            embedding_latency_ms=embedding_latency_ms,
        )
        for variant in variants
    ]
    subset = _evaluate_fixed_subset(
        variants=variants,
        context=context,
        top_n=10,
        embedding_bundle=embedding_bundle,
        embedding_latency_ms=embedding_latency_ms,
        subset_size=args.rerank_subset_size,
    )
    for result in results:
        result["seed"] = seed if args.source == "synthetic" else None
    if subset:
        for result in subset["results"]:
            result["seed"] = seed if args.source == "synthetic" else None
    return {
        "seed": seed if args.source == "synthetic" else None,
        "source": args.source,
        "counts": context["counts"],
        "warnings": context["warnings"],
        "results": results,
        "reranker_subset_comparison": subset,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Evaluate recommendation variants.")
    parser.add_argument("--source", choices=["synthetic", "db"], default="synthetic")
    parser.add_argument("--variants", default="tfidf,e5,e5_rerank,production_hybrid")
    parser.add_argument("--test-days", type=int, default=14)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--repeat-seeds", default="")
    parser.add_argument(
        "--rerank-user-limit",
        type=int,
        default=100,
        help="Limit reranker-involved variants for CPU runtime; 0 means full test users.",
    )
    parser.add_argument(
        "--rerank-subset-size",
        type=int,
        default=100,
        help="Synthetic fixed apples-to-apples subset size for reranker comparison.",
    )
    args = parser.parse_args()

    seeds = [args.seed]
    if args.repeat_seeds:
        seeds = [int(seed.strip()) for seed in args.repeat_seeds.split(",") if seed.strip()]

    runs = [_run_for_seed(args, seed) for seed in seeds]
    all_results = [result for run in runs for result in run["results"]]
    subset_results = [
        run["reranker_subset_comparison"]
        for run in runs
        if run.get("reranker_subset_comparison")
    ]
    warnings = []
    for run in runs:
        warnings.extend(run["warnings"])
    warnings = sorted(set(warnings))

    main_table = _main_table(all_results)
    cold_table = _cold_table(all_results)
    subset_table = _subset_table(subset_results[0]) if subset_results else None
    summary_table = _summary_table(all_results)
    payload = {
        "created_at": datetime.now(timezone.utc).isoformat(),
        "source": args.source,
        "variants": [variant.strip() for variant in args.variants.split(",") if variant.strip()],
        "counts": runs[0]["counts"] if runs else {},
        "warnings": warnings,
        "runs": runs,
        "results": all_results,
        "reranker_subset_comparison": subset_results[0] if subset_results else None,
    }
    json_path, md_path = _save_results(payload, main_table, cold_table, subset_table, summary_table)

    if warnings:
        print("\n".join(f"WARNING: {warning}" for warning in warnings))
        print()
    print(main_table)
    print()
    print(cold_table)
    if subset_table:
        print()
        print("## Synthetic fixed subset comparison")
        print()
        print(subset_table)
    if summary_table:
        print()
        print(summary_table)
    print()
    print(f"Saved JSON: {json_path}")
    print(f"Saved Markdown: {md_path}")


if __name__ == "__main__":
    main()
