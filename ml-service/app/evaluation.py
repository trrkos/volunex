"""Evaluation utilities for recommendation ranking experiments."""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta, timezone
from math import log2
from typing import Any, Iterable


def _get_user_id(item: dict[str, Any]) -> str | None:
    return item.get("user_id") or item.get("userId") or item.get("volunteer_id") or item.get("volunteerId")


def _get_item_id(item: dict[str, Any]) -> str | None:
    return item.get("opportunity_id") or item.get("opportunityId") or item.get("item_id") or item.get("itemId")


def _parse_timestamp(value: Any) -> datetime | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)
    if isinstance(value, str):
        raw = value.strip()
        if not raw:
            return None
        if raw.endswith("Z"):
            raw = raw[:-1] + "+00:00"
        try:
            parsed = datetime.fromisoformat(raw)
        except ValueError:
            return None
        if parsed.tzinfo is None:
            return parsed.replace(tzinfo=timezone.utc)
        return parsed.astimezone(timezone.utc)
    return None


def _application_timestamp(application: dict[str, Any]) -> datetime | None:
    for key in ("timestamp", "applied_at", "appliedAt", "appliedDate", "created_at", "createdAt", "updatedAt"):
        parsed = _parse_timestamp(application.get(key))
        if parsed is not None:
            return parsed
    return None


def _leave_last_out(applications: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    by_user: dict[str, list[tuple[datetime, int, dict[str, Any]]]] = defaultdict(list)
    train: list[dict[str, Any]] = []
    test: list[dict[str, Any]] = []

    for index, application in enumerate(applications):
        user_id = _get_user_id(application)
        timestamp = _application_timestamp(application) or datetime.fromtimestamp(index, tz=timezone.utc)
        if not user_id:
            train.append(application)
            continue
        by_user[user_id].append((timestamp, index, application))

    for rows in by_user.values():
        rows.sort(key=lambda row: (row[0], row[1]))
        if len(rows) == 1:
            train.append(rows[0][2])
            continue
        test.append(rows[-1][2])
        train.extend(row[2] for row in rows[:-1])

    return train, test


def temporal_split(
    applications: Iterable[dict[str, Any]],
    test_days: int = 14,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Split applications by recency, falling back to leave-last-out per user.

    The max timestamp in the provided data defines the temporal boundary.
    Interactions in the test window are never included in train.
    """

    rows = [dict(application) for application in applications]
    if not rows:
        return [], []

    dated = [(application, _application_timestamp(application)) for application in rows]
    timestamps = [timestamp for _, timestamp in dated if timestamp is not None]
    if not timestamps:
        return _leave_last_out(rows)

    cutoff = max(timestamps) - timedelta(days=max(0, test_days))
    train = [application for application, timestamp in dated if timestamp is None or timestamp < cutoff]
    test = [application for application, timestamp in dated if timestamp is not None and timestamp >= cutoff]

    users_with_test = {_get_user_id(application) for application in test if _get_user_id(application)}
    if not test or not users_with_test:
        return _leave_last_out(rows)

    return train, test


def precision_at_k(recommendations: list[str], ground_truth: set[str], k: int) -> float:
    if k <= 0 or not ground_truth:
        return 0.0
    top_k = recommendations[:k]
    hits = sum(1 for item_id in top_k if item_id in ground_truth)
    return hits / k


def recall_at_k(recommendations: list[str], ground_truth: set[str], k: int) -> float:
    if k <= 0 or not ground_truth:
        return 0.0
    top_k = recommendations[:k]
    hits = sum(1 for item_id in top_k if item_id in ground_truth)
    return hits / len(ground_truth)


def ndcg_at_k(recommendations: list[str], ground_truth: set[str], k: int) -> float:
    if k <= 0 or not ground_truth:
        return 0.0
    dcg = 0.0
    for rank, item_id in enumerate(recommendations[:k], start=1):
        if item_id in ground_truth:
            dcg += 1.0 / log2(rank + 1)
    ideal_hits = min(len(ground_truth), k)
    idcg = sum(1.0 / log2(rank + 1) for rank in range(1, ideal_hits + 1))
    if idcg == 0:
        return 0.0
    return dcg / idcg


def mrr_at_k(recommendations: list[str], ground_truth: set[str], k: int) -> float:
    if k <= 0 or not ground_truth:
        return 0.0
    for rank, item_id in enumerate(recommendations[:k], start=1):
        if item_id in ground_truth:
            return 1.0 / rank
    return 0.0


def catalog_coverage(recommendations: Any, total_items: int | set[str], k: int) -> float:
    if k <= 0:
        return 0.0
    if isinstance(total_items, set):
        denominator = len(total_items)
    else:
        denominator = int(total_items)
    if denominator <= 0:
        return 0.0

    if isinstance(recommendations, dict):
        recommendation_lists = recommendations.values()
    else:
        recommendation_lists = recommendations

    covered: set[str] = set()
    for recs in recommendation_lists:
        covered.update(str(item_id) for item_id in list(recs)[:k])
    return len(covered) / denominator


def evaluate_ranking(
    recommendations_by_user: dict[str, list[str]],
    ground_truth_by_user: dict[str, set[str]],
    all_item_ids: set[str],
    ks: list[int] | None = None,
) -> dict[str, float | int]:
    ks = ks or [5, 10]
    metrics: dict[str, float | int] = {}
    sums: dict[str, float] = defaultdict(float)
    evaluated_users = 0
    skipped_users = 0
    evaluated_recommendations: dict[str, list[str]] = {}

    for user_id, ground_truth in ground_truth_by_user.items():
        if not ground_truth:
            skipped_users += 1
            continue
        recs = recommendations_by_user.get(user_id, [])
        evaluated_recommendations[user_id] = recs
        evaluated_users += 1
        for k in ks:
            sums[f"precision@{k}"] += precision_at_k(recs, ground_truth, k)
            sums[f"recall@{k}"] += recall_at_k(recs, ground_truth, k)
            sums[f"ndcg@{k}"] += ndcg_at_k(recs, ground_truth, k)
            sums[f"mrr@{k}"] += mrr_at_k(recs, ground_truth, k)

    for k in ks:
        for metric_name in ("precision", "recall", "ndcg", "mrr"):
            key = f"{metric_name}@{k}"
            metrics[key] = round(sums[key] / evaluated_users, 6) if evaluated_users else 0.0
        metrics[f"coverage@{k}"] = round(catalog_coverage(evaluated_recommendations, all_item_ids, k), 6)

    metrics["evaluated_users"] = evaluated_users
    metrics["skipped_users"] = skipped_users
    return metrics


def cold_start_users(
    train_interactions: Iterable[dict[str, Any]],
    threshold: int = 3,
    all_user_ids: Iterable[str] | None = None,
) -> set[str]:
    counts: dict[str, int] = defaultdict(int)
    seen_users: set[str] = set(str(user_id) for user_id in all_user_ids or [])
    for interaction in train_interactions:
        user_id = _get_user_id(interaction)
        if not user_id:
            continue
        seen_users.add(user_id)
        counts[user_id] += 1
    return {user_id for user_id in seen_users if counts[user_id] < threshold}
