"""
POST /predictions/volunteer-activity

Linear regression + seasonal decomposition to forecast volunteer activity
for the next 3 months based on historical hour entries.

Pure Python implementation — only numpy is required (no sklearn/torch).
"""

from __future__ import annotations

import calendar
from datetime import datetime, date
from typing import Literal

import numpy as np
from fastapi import APIRouter
from pydantic import BaseModel, Field

router = APIRouter(prefix="/predictions", tags=["predictions"])

# ---------------------------------------------------------------------------
# Request / Response models
# ---------------------------------------------------------------------------


class HistoricalEntry(BaseModel):
    date: str = Field(..., description="ISO date string YYYY-MM-DD")
    hours: float


class PredictionEntry(BaseModel):
    date: str
    predictedHours: float
    confidence: float


class PredictActivityRequest(BaseModel):
    userId: str
    historicalData: list[HistoricalEntry] = Field(default_factory=list)


class PredictActivityResponse(BaseModel):
    predictions: list[PredictionEntry]
    trend: Literal["growing", "stable", "declining"]
    peakMonth: str
    totalPredictedHours: float
    insights: list[str]


# ---------------------------------------------------------------------------
# Core algorithm
# ---------------------------------------------------------------------------

MONTH_NAMES_RU = [
    "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
    "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь",
]


def _aggregate_by_month(entries: list[HistoricalEntry]) -> dict[str, float]:
    """Sum hours per YYYY-MM bucket."""
    totals: dict[str, float] = {}
    for e in entries:
        try:
            key = e.date[:7]  # 'YYYY-MM'
            totals[key] = totals.get(key, 0.0) + e.hours
        except Exception:
            pass
    return totals


def _r2_score(y_true: np.ndarray, y_pred: np.ndarray) -> float:
    ss_res = float(np.sum((y_true - y_pred) ** 2))
    ss_tot = float(np.sum((y_true - np.mean(y_true)) ** 2))
    if ss_tot == 0:
        return 1.0
    return max(0.0, 1.0 - ss_res / ss_tot)


def _next_month_key(year: int, month: int, offset: int) -> tuple[int, int]:
    """Advance (year, month) by `offset` months."""
    month += offset
    year += (month - 1) // 12
    month = (month - 1) % 12 + 1
    return year, month


def predict_activity(historical: list[HistoricalEntry]) -> PredictActivityResponse:
    monthly = _aggregate_by_month(historical)

    # Need at least 2 data points for a meaningful regression
    if len(monthly) < 2:
        return _fallback_response(monthly)

    sorted_keys = sorted(monthly.keys())
    y = np.array([monthly[k] for k in sorted_keys], dtype=float)
    x = np.arange(len(y), dtype=float)

    # Linear regression (degree-1 polyfit)
    coeffs = np.polyfit(x, y, 1)
    slope, intercept = float(coeffs[0]), float(coeffs[1])

    y_pred_historical = slope * x + intercept
    r2 = _r2_score(y, y_pred_historical)

    # Seasonal factors: monthly averages normalised to 1.0
    month_sums: dict[int, list[float]] = {}
    for k, v in monthly.items():
        m = int(k.split("-")[1])
        month_sums.setdefault(m, []).append(v)

    month_avgs = {m: float(np.mean(vs)) for m, vs in month_sums.items()}
    global_avg = float(np.mean(list(month_avgs.values()))) if month_avgs else 1.0

    def seasonal_factor(month: int) -> float:
        if global_avg == 0:
            return 1.0
        return month_avgs.get(month, global_avg) / global_avg

    # Predict next 3 months
    last_key = sorted_keys[-1]
    last_year, last_month = int(last_key[:4]), int(last_key[5:7])

    predictions: list[PredictionEntry] = []
    for offset in range(1, 4):
        next_x = len(y) - 1 + offset
        trend_value = slope * next_x + intercept
        pred_year, pred_month = _next_month_key(last_year, last_month, offset)
        sf = seasonal_factor(pred_month)
        predicted = max(0.0, trend_value * sf)

        # Confidence: high R² → high confidence, capped [0.3, 0.95]
        # Also decreases with prediction horizon
        confidence = round(min(0.95, max(0.3, r2 * (1.0 - 0.05 * offset))), 2)

        first_day = f"{pred_year:04d}-{pred_month:02d}-01"
        predictions.append(PredictionEntry(
            date=first_day,
            predictedHours=round(predicted, 1),
            confidence=confidence,
        ))

    # Trend direction: slope relative to mean activity
    mean_activity = float(np.mean(y)) if len(y) > 0 else 1.0
    relative_slope = slope / mean_activity if mean_activity > 0 else slope
    if relative_slope > 0.05:
        trend: Literal["growing", "stable", "declining"] = "growing"
    elif relative_slope < -0.05:
        trend = "declining"
    else:
        trend = "stable"

    # Peak month across all historical + predicted data
    all_month_avgs = dict(month_avgs)
    for p in predictions:
        m = int(p.date[5:7])
        all_month_avgs[m] = all_month_avgs.get(m, 0.0) + p.predictedHours
    peak_month_num = max(all_month_avgs, key=lambda m: all_month_avgs[m])
    peak_month = MONTH_NAMES_RU[peak_month_num - 1]

    total_predicted = round(sum(p.predictedHours for p in predictions), 1)

    insights = _generate_insights(trend, peak_month, total_predicted, y, predictions, r2)

    return PredictActivityResponse(
        predictions=predictions,
        trend=trend,
        peakMonth=peak_month,
        totalPredictedHours=total_predicted,
        insights=insights,
    )


def _fallback_response(monthly: dict[str, float]) -> PredictActivityResponse:
    """Return a minimal response when there's not enough historical data."""
    today = date.today()
    predictions = []
    for offset in range(1, 4):
        pred_year, pred_month = _next_month_key(today.year, today.month, offset)
        predictions.append(PredictionEntry(
            date=f"{pred_year:04d}-{pred_month:02d}-01",
            predictedHours=0.0,
            confidence=0.3,
        ))
    return PredictActivityResponse(
        predictions=predictions,
        trend="stable",
        peakMonth=MONTH_NAMES_RU[today.month - 1],
        totalPredictedHours=0.0,
        insights=[
            "Недостаточно данных для построения прогноза.",
            "Начните волонтёрить, и через несколько месяцев появится персональный прогноз.",
        ],
    )


def _generate_insights(
    trend: str,
    peak_month: str,
    total_predicted: float,
    historical: np.ndarray,
    predictions: list[PredictionEntry],
    r2: float,
) -> list[str]:
    insights: list[str] = []

    # Trend-based insight
    if trend == "growing":
        insights.append(
            "Ваша активность растёт! Вы стабильно увеличиваете вклад в волонтёрство."
        )
    elif trend == "declining":
        insights.append(
            "Активность немного снижается. Попробуйте найти новые проекты, которые вас вдохновят."
        )
    else:
        insights.append(
            "Ваша активность стабильна — отличный результат для долгосрочного волонтёрства."
        )

    # Peak month insight
    insights.append(
        f"Ожидаемый пик активности — {peak_month}. Это хорошее время для крупных проектов."
    )

    # Volume insight
    recent_avg = float(np.mean(historical[-3:])) if len(historical) >= 3 else float(np.mean(historical))
    next_month_hours = predictions[0].predictedHours if predictions else 0.0
    if next_month_hours > recent_avg * 1.1:
        insights.append(
            f"Следующий месяц ожидается активнее среднего: прогноз {next_month_hours:.1f} ч."
        )
    elif next_month_hours < recent_avg * 0.9 and recent_avg > 0:
        insights.append(
            f"Следующий месяц может быть менее насыщенным: прогноз {next_month_hours:.1f} ч."
        )
    else:
        insights.append(
            f"Ожидается {total_predicted:.0f} часов за следующие 3 месяца."
        )

    # Confidence insight
    if r2 >= 0.7:
        insights.append("Прогноз построен на устойчивой закономерности — высокая надёжность.")
    elif r2 >= 0.4:
        insights.append("Прогноз ориентировочный — активность немного нерегулярная.")
    else:
        insights.append("Активность нерегулярная, прогноз носит приблизительный характер.")

    return insights[:3]


# ---------------------------------------------------------------------------
# Endpoint
# ---------------------------------------------------------------------------


@router.post("/volunteer-activity", response_model=PredictActivityResponse)
def predict_volunteer_activity(req: PredictActivityRequest) -> PredictActivityResponse:
    return predict_activity(req.historicalData)
