from __future__ import annotations

import math

from fastapi import APIRouter
from pydantic import BaseModel, Field

router = APIRouter()


# ── Request / Response models ───────────────────────────────

class AvailableVolunteer(BaseModel):
    userId: str
    lat: float | None = None
    lng: float | None = None
    skills: list[str] = []
    currentStreak: int = 0
    totalHours: float = 0.0
    dnaType: str | None = None


class MatchVolunteersRequest(BaseModel):
    crisisLat: float
    crisisLng: float
    radiusKm: float = Field(gt=0)
    requiredSkills: list[str] = []
    neededCount: int = Field(ge=1)
    availableVolunteers: list[AvailableVolunteer] = []


class MatchedVolunteer(BaseModel):
    userId: str
    score: float
    distanceKm: float
    skillMatch: float
    reasons: list[str]


class MatchVolunteersResponse(BaseModel):
    matched: list[MatchedVolunteer]
    totalFound: int


# ── Helpers ─────────────────────────────────────────────────

_EARTH_RADIUS_KM = 6371.0


def _haversine(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle distance between two points in km."""
    rlat1, rlng1, rlat2, rlng2 = (
        math.radians(lat1),
        math.radians(lng1),
        math.radians(lat2),
        math.radians(lng2),
    )
    dlat = rlat2 - rlat1
    dlng = rlng2 - rlng1
    a = math.sin(dlat / 2) ** 2 + math.cos(rlat1) * math.cos(rlat2) * math.sin(dlng / 2) ** 2
    return 2 * _EARTH_RADIUS_KM * math.asin(math.sqrt(a))


def _skill_overlap(required: list[str], volunteer: list[str]) -> float:
    if not required:
        return 1.0
    req_set = {s.lower() for s in required}
    vol_set = {s.lower() for s in volunteer}
    return len(req_set & vol_set) / len(req_set)


_MAX_STREAK = 365
_MAX_HOURS = 2000


def _reliability(streak: int, total_hours: float) -> float:
    streak_norm = min(streak / _MAX_STREAK, 1.0)
    hours_norm = min(total_hours / _MAX_HOURS, 1.0)
    return streak_norm * 0.5 + hours_norm * 0.5


# ── Endpoint ────────────────────────────────────────────────

@router.post("/match-volunteers", response_model=MatchVolunteersResponse)
async def match_volunteers(body: MatchVolunteersRequest) -> MatchVolunteersResponse:
    candidates: list[MatchedVolunteer] = []

    for v in body.availableVolunteers:
        if v.lat is None or v.lng is None:
            continue

        dist = _haversine(body.crisisLat, body.crisisLng, v.lat, v.lng)
        if dist > body.radiusKm:
            continue

        geo_score = max(0.0, 1.0 - dist / body.radiusKm)
        skill_score = _skill_overlap(body.requiredSkills, v.skills)
        rel_score = _reliability(v.currentStreak, v.totalHours)

        total = geo_score * 0.4 + skill_score * 0.35 + rel_score * 0.25

        reasons: list[str] = []
        if dist < 2:
            reasons.append(f"Очень близко ({dist:.1f} км)")
        elif dist < 5:
            reasons.append(f"Рядом ({dist:.1f} км)")
        else:
            reasons.append(f"В пределах {dist:.1f} км")

        if skill_score == 1.0 and body.requiredSkills:
            reasons.append("Все необходимые навыки")
        elif skill_score > 0:
            matched_count = int(skill_score * len(body.requiredSkills))
            reasons.append(f"Совпадение навыков: {matched_count}/{len(body.requiredSkills)}")

        if v.currentStreak >= 7:
            reasons.append(f"Активный стрик: {v.currentStreak} дн.")

        if v.totalHours >= 50:
            reasons.append(f"Опыт: {v.totalHours:.0f} ч.")

        candidates.append(
            MatchedVolunteer(
                userId=v.userId,
                score=round(total, 4),
                distanceKm=round(dist, 2),
                skillMatch=round(skill_score, 4),
                reasons=reasons,
            )
        )

    candidates.sort(key=lambda c: c.score, reverse=True)
    limit = body.neededCount * 2
    top = candidates[:limit]

    return MatchVolunteersResponse(matched=top, totalFound=len(candidates))
