"""
POST /scheduling/suggest-timing
GET  /scheduling/popular-times

Optimal event timing ML recommendations based on historical opportunity data.
Aggregates applications by day-of-week + hour + category to score time slots.

Pure Python implementation — no external ML APIs required.
"""

from __future__ import annotations

import calendar
import logging
from collections import defaultdict
from typing import Any

from fastapi import APIRouter, Query
from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)

router = APIRouter(tags=["scheduling"])

DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
DAY_NAMES_RU = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"]

TIME_SLOTS = [
    ("Morning (9-12)", range(9, 12)),
    ("Afternoon (12-16)", range(12, 16)),
    ("Evening (16-20)", range(16, 20)),
]


# ---------------------------------------------------------------------------
# Request / Response models
# ---------------------------------------------------------------------------


class SuggestTimingRequest(BaseModel):
    category: str
    city: str | None = None
    durationHours: int = 4
    targetVolunteers: int = 10
    organizerId: str = ""
    historicalData: list[dict[str, Any]] = Field(
        default_factory=list,
        description="Historical opportunity data: [{dayOfWeek, hour, applicationsCount, category, city}]",
    )


class TimingRecommendation(BaseModel):
    dayOfWeek: str
    timeOfDay: str
    score: float
    expectedApplicants: int
    reasoning: str


class SuggestTimingResponse(BaseModel):
    recommendations: list[TimingRecommendation]
    bestSlot: TimingRecommendation | None = None
    insights: list[str]


class PopularTimeEntry(BaseModel):
    dayOfWeek: str
    hour: int
    avgApplications: float


# ---------------------------------------------------------------------------
# Core algorithm
# ---------------------------------------------------------------------------


def _aggregate_patterns(
    data: list[dict[str, Any]],
) -> dict[tuple[str, int], list[float]]:
    """Group applications by (dayOfWeek, hour) → list of application counts."""
    patterns: dict[tuple[str, int], list[float]] = defaultdict(list)
    for entry in data:
        day = str(entry.get("dayOfWeek", ""))
        hour = int(entry.get("hour", 10))
        count = float(entry.get("applicationsCount", 0))
        if day:
            patterns[(day, hour)].append(count)
    return patterns


def _aggregate_by_category(
    data: list[dict[str, Any]],
    category: str,
) -> dict[tuple[str, int], list[float]]:
    """Same-category subset aggregation."""
    filtered = [e for e in data if str(e.get("category", "")).lower() == category.lower()]
    return _aggregate_patterns(filtered)


def _aggregate_by_city(
    data: list[dict[str, Any]],
    city: str,
) -> dict[tuple[str, int], list[float]]:
    """Same-city subset aggregation."""
    filtered = [e for e in data if str(e.get("city", "")).lower() == city.lower()]
    return _aggregate_patterns(filtered)


def _avg(values: list[float]) -> float:
    return sum(values) / len(values) if values else 0.0


def _slot_hours(time_of_day: str) -> range:
    for name, hours in TIME_SLOTS:
        if name == time_of_day:
            return hours
    return range(9, 12)


def _score_slots(
    all_patterns: dict[tuple[str, int], list[float]],
    cat_patterns: dict[tuple[str, int], list[float]],
    city_patterns: dict[tuple[str, int], list[float]],
    category: str,
    city: str | None,
) -> list[TimingRecommendation]:
    """Score each (day, timeSlot) combination."""
    global_avg = max(
        1.0,
        _avg([v for vals in all_patterns.values() for v in vals]),
    )

    scored: list[tuple[float, TimingRecommendation]] = []

    for day in DAY_NAMES:
        for slot_name, slot_hours in TIME_SLOTS:
            hour_avgs = [
                _avg(all_patterns.get((day, h), []))
                for h in slot_hours
            ]
            base_avg = _avg(hour_avgs) if hour_avgs else 0.0

            cat_hour_avgs = [
                _avg(cat_patterns.get((day, h), []))
                for h in slot_hours
            ]
            cat_avg = _avg(cat_hour_avgs) if cat_hour_avgs else 0.0

            category_boost = 1.2 if cat_avg > 0 else 1.0
            city_boost = 1.0
            if city:
                city_hour_avgs = [
                    _avg(city_patterns.get((day, h), []))
                    for h in slot_hours
                ]
                city_avg = _avg(city_hour_avgs) if city_hour_avgs else 0.0
                if city_avg > 0:
                    city_boost = 1.1

            raw_score = base_avg * category_boost * city_boost

            score = min(100.0, round((raw_score / global_avg) * 50, 1)) if global_avg > 0 else 0.0
            expected = max(1, round(raw_score * category_boost))

            reasoning = _build_reasoning(day, slot_name, base_avg, cat_avg, category, global_avg)

            scored.append((
                score,
                TimingRecommendation(
                    dayOfWeek=day,
                    timeOfDay=slot_name,
                    score=score,
                    expectedApplicants=expected,
                    reasoning=reasoning,
                ),
            ))

    scored.sort(key=lambda x: -x[0])
    return [rec for _, rec in scored[:5]]


def _build_reasoning(
    day: str,
    slot: str,
    base_avg: float,
    cat_avg: float,
    category: str,
    global_avg: float,
) -> str:
    parts: list[str] = []

    is_weekend = day in ("Saturday", "Sunday")
    if is_weekend and base_avg > global_avg * 1.2:
        ratio = round(base_avg / max(1, global_avg), 1)
        parts.append(f"Weekends get {ratio}x more volunteers than weekdays")

    if "Morning" in slot and base_avg > global_avg * 0.9:
        parts.append("Morning slots (9-12) have better attendance rates")
    elif "Evening" in slot:
        parts.append("Evening slots attract working professionals")

    if cat_avg > 0:
        parts.append(f"{category} events perform well in this time slot")

    if not parts:
        parts.append(f"Historical data shows good volunteer engagement for {day} {slot}")

    return ". ".join(parts)


def _generate_insights(
    all_patterns: dict[tuple[str, int], list[float]],
    cat_patterns: dict[tuple[str, int], list[float]],
    category: str,
    recommendations: list[TimingRecommendation],
) -> list[str]:
    insights: list[str] = []

    weekend_vals = [
        v
        for (day, _h), vals in all_patterns.items()
        if day in ("Saturday", "Sunday")
        for v in vals
    ]
    weekday_vals = [
        v
        for (day, _h), vals in all_patterns.items()
        if day not in ("Saturday", "Sunday")
        for v in vals
    ]
    w_avg = _avg(weekend_vals)
    wd_avg = _avg(weekday_vals)
    if wd_avg > 0 and w_avg > wd_avg * 1.5:
        ratio = round(w_avg / wd_avg, 1)
        insights.append(f"Мероприятия категории «{category}» получают в {ratio}x больше волонтёров по выходным")

    morning_vals = [
        v
        for (_, h), vals in all_patterns.items()
        if 9 <= h < 12
        for v in vals
    ]
    other_vals = [
        v
        for (_, h), vals in all_patterns.items()
        if h >= 12
        for v in vals
    ]
    m_avg = _avg(morning_vals)
    o_avg = _avg(other_vals)
    if o_avg > 0 and m_avg > o_avg * 1.2:
        pct = round((m_avg / o_avg - 1) * 100)
        insights.append(f"Утренние слоты (9-12) показывают на {pct}% лучшую посещаемость")

    if recommendations:
        best = recommendations[0]
        insights.append(f"Лучшее время для вашего события: {best.dayOfWeek}, {best.timeOfDay}")

    if not insights:
        insights.append("Собирайте больше данных для точных рекомендаций")

    return insights[:5]


_FALLBACK_DATA: list[dict[str, Any]] = [
    {"dayOfWeek": "Saturday", "hour": 10, "applicationsCount": 24, "category": "Экология", "city": "Москва"},
    {"dayOfWeek": "Saturday", "hour": 11, "applicationsCount": 22, "category": "Экология", "city": "Москва"},
    {"dayOfWeek": "Saturday", "hour": 14, "applicationsCount": 18, "category": "Экология", "city": "Москва"},
    {"dayOfWeek": "Sunday", "hour": 10, "applicationsCount": 20, "category": "Экология", "city": "Москва"},
    {"dayOfWeek": "Sunday", "hour": 11, "applicationsCount": 17, "category": "Экология", "city": "Москва"},
    {"dayOfWeek": "Sunday", "hour": 15, "applicationsCount": 12, "category": "Образование", "city": "Москва"},
    {"dayOfWeek": "Monday", "hour": 10, "applicationsCount": 8, "category": "Экология", "city": "Москва"},
    {"dayOfWeek": "Wednesday", "hour": 18, "applicationsCount": 10, "category": "Социальная помощь", "city": "Москва"},
    {"dayOfWeek": "Friday", "hour": 17, "applicationsCount": 9, "category": "Культура", "city": "Москва"},
    {"dayOfWeek": "Saturday", "hour": 10, "applicationsCount": 30, "category": "Помощь животным", "city": "Санкт-Петербург"},
    {"dayOfWeek": "Saturday", "hour": 9, "applicationsCount": 15, "category": "Образование", "city": "Москва"},
    {"dayOfWeek": "Saturday", "hour": 11, "applicationsCount": 14, "category": "Спорт", "city": "Москва"},
    {"dayOfWeek": "Sunday", "hour": 14, "applicationsCount": 13, "category": "Культура", "city": "Москва"},
    {"dayOfWeek": "Tuesday", "hour": 10, "applicationsCount": 6, "category": "Экология", "city": "Москва"},
    {"dayOfWeek": "Thursday", "hour": 16, "applicationsCount": 7, "category": "Социальная помощь", "city": "Москва"},
]


def suggest_timing(req: SuggestTimingRequest) -> SuggestTimingResponse:
    data = req.historicalData if req.historicalData else _FALLBACK_DATA

    all_patterns = _aggregate_patterns(data)
    cat_patterns = _aggregate_by_category(data, req.category)
    city_patterns = _aggregate_by_city(data, req.city) if req.city else {}

    recommendations = _score_slots(
        all_patterns, cat_patterns, city_patterns, req.category, req.city,
    )

    best_slot = recommendations[0] if recommendations else None
    insights = _generate_insights(all_patterns, cat_patterns, req.category, recommendations)

    return SuggestTimingResponse(
        recommendations=recommendations,
        bestSlot=best_slot,
        insights=insights,
    )


def get_popular_times(
    data: list[dict[str, Any]],
    category: str | None,
    city: str | None,
) -> list[PopularTimeEntry]:
    filtered = data
    if category:
        filtered = [e for e in filtered if str(e.get("category", "")).lower() == category.lower()]
    if city:
        filtered = [e for e in filtered if str(e.get("city", "")).lower() == city.lower()]

    patterns = _aggregate_patterns(filtered)
    results: list[PopularTimeEntry] = []
    for (day, hour), vals in sorted(patterns.items()):
        results.append(PopularTimeEntry(
            dayOfWeek=day,
            hour=hour,
            avgApplications=round(_avg(vals), 1),
        ))

    results.sort(key=lambda x: -x.avgApplications)
    return results


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


@router.post("/suggest-timing", response_model=SuggestTimingResponse)
def suggest_timing_endpoint(req: SuggestTimingRequest) -> SuggestTimingResponse:
    return suggest_timing(req)


@router.get("/popular-times")
def popular_times_endpoint(
    category: str | None = Query(default=None),
    city: str | None = Query(default=None),
) -> list[PopularTimeEntry]:
    return get_popular_times(_FALLBACK_DATA, category, city)
