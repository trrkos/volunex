import logging
import math
import os

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity as sklearn_cosine

from .models import (
    VolunteerProfile,
    OpportunityItem,
    InteractionRecord,
    HybridScore,
    ReasonDetail,
    CFScore,
)
from .recommender import TFIDF_FALLBACK, recommend as bert_recommend
from .collaborative_filter import (
    CF_ENGINE_LEGACY,
    CF_ENGINE_LIGHTFM,
    HybridCollaborativeFilter,
)
from .reranker import Reranker

logger = logging.getLogger(__name__)

_cf = HybridCollaborativeFilter()
DEFAULT_RERANK_TOP_K = 50


def _semantic_engine_from_results(results) -> str:
    for result in results:
        for reason in result.reasons:
            if reason.startswith("engine:"):
                return reason.split(":", 1)[1]
    return TFIDF_FALLBACK


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, str(default)))
    except (TypeError, ValueError):
        return default


def _build_rerank_query(volunteer: VolunteerProfile) -> str:
    parts: list[str] = []
    if volunteer.city:
        parts.append(volunteer.city)
    parts.extend(volunteer.categories)
    parts.extend(volunteer.skills)
    if volunteer.bio:
        parts.append(volunteer.bio)
    return " ".join(part for part in parts if part).strip()


def _build_rerank_candidate_text(opp: OpportunityItem) -> str:
    parts: list[str] = [opp.title, opp.description]
    if opp.city:
        parts.append(opp.city)
    parts.extend(opp.categories)
    parts.extend(opp.skills)
    tags = getattr(opp, "tags", None)
    if tags:
        parts.extend(tags)
    return " ".join(part for part in parts if part).strip()


# ── Haversine ──────────────────────────────────────────────

def _haversine(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Distance between two points on Earth in km."""
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(dlng / 2) ** 2
    )
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _geo_distance_label(km: float) -> str:
    if km < 2:
        return f"Совсем рядом ({km:.1f} км)"
    if km < 10:
        return f"Очень близко ({km:.1f} км)"
    if km < 50:
        return f"В пределах досягаемости ({km:.0f} км)"
    return "Удалённая инициатива"


def _geo_score(km: float) -> float:
    """Map distance to a 0..0.5 rule-score component."""
    if km < 2:
        return 0.5
    if km < 10:
        return 0.4
    if km < 50:
        return 0.25
    return 0.05


# ── Review affinity ────────────────────────────────────────

def _compute_review_affinity(
    volunteer_texts: list[str],
    opportunity_texts: list[str],
) -> float | None:
    """TF-IDF cosine similarity between volunteer's review vocabulary
    and opportunity's review vocabulary.  Returns None when data is missing."""
    if not volunteer_texts or not opportunity_texts:
        return None
    vol_corpus = " ".join(volunteer_texts)
    opp_corpus = " ".join(opportunity_texts)
    try:
        vectorizer = TfidfVectorizer(min_df=1, ngram_range=(1, 2))
        tfidf = vectorizer.fit_transform([vol_corpus, opp_corpus])
        sim = float(sklearn_cosine(tfidf[0:1], tfidf[1:2])[0][0])
        return sim
    except Exception:
        return None


# ── Rule score ─────────────────────────────────────────────

def _rule_score(
    volunteer: VolunteerProfile,
    opp: OpportunityItem,
) -> float:
    score = 0.0

    has_coords = (
        volunteer.lat is not None
        and volunteer.lng is not None
        and opp.lat is not None
        and opp.lng is not None
    )
    if has_coords:
        km = _haversine(volunteer.lat, volunteer.lng, opp.lat, opp.lng)  # type: ignore[arg-type]
        score += _geo_score(km)
    elif (
        volunteer.city
        and opp.city
        and volunteer.city.lower() == opp.city.lower()
    ):
        score += 0.3

    vol_cats = set(c.lower() for c in volunteer.categories)
    opp_cats = set(c.lower() for c in opp.categories)
    overlap = len(vol_cats & opp_cats)
    if overlap > 0:
        score += min(0.5, overlap * 0.25)

    return min(1.0, score)


# ── Build reasons ──────────────────────────────────────────

def _build_hybrid_reasons(
    volunteer: VolunteerProfile,
    opp: OpportunityItem,
    bert_score: float | None,
    cf_score: CFScore | None,
    rule_score: float,
    final_score: float,
    review_affinity: float | None = None,
    semantic_engine: str = TFIDF_FALLBACK,
    rerank_applied: bool = False,
    cf_engine_reason: str | None = None,
) -> tuple[list[str], str, list[ReasonDetail]]:
    """Build human-readable reasons + structured ReasonDetail list."""
    reasons: list[str] = []
    details: list[ReasonDetail] = []
    algorithms_used: list[str] = []

    # CF
    if cf_score and cf_score.score > 0.1:
        algorithms_used.append("cf")
        if cf_score.confidence == "high":
            label = (
                f"Похожие волонтёры ({cf_score.similarUsers}+ чел.) "
                "активно участвовали в этой инициативе"
            )
        elif cf_score.confidence == "medium":
            label = "Волонтёры с похожим профилем выбирали эту инициативу"
        else:
            label = "Коллаборативная фильтрация выявила интерес"
        reasons.append(label)
        details.append(ReasonDetail(type="cf", label=label))

    # BERT
    if bert_score is not None and bert_score > 0.3:
        algorithms_used.append("bert")
        if bert_score >= 0.7:
            label = (
                "Нейросеть определила высокое семантическое "
                "сходство с вашим профилем"
            )
        elif bert_score >= 0.5:
            label = (
                "Смысловое соответствие профиля и инициативы "
                "по оценке нейросети"
            )
        else:
            label = "Текстовое сходство с вашим профилем"
        reasons.append(label)
        details.append(ReasonDetail(type="bert", label=label))

    # Category overlap
    vol_cats = set(c.lower() for c in volunteer.categories)
    opp_cats = set(c.lower() for c in opp.categories)
    matching = vol_cats & opp_cats
    if matching:
        label = f"Совпадение по направлениям: {', '.join(matching)}"
        reasons.append(label)
        details.append(ReasonDetail(type="category", label=label))

    # Geo distance (Haversine) or city fallback
    has_coords = (
        volunteer.lat is not None
        and volunteer.lng is not None
        and opp.lat is not None
        and opp.lng is not None
    )
    if has_coords:
        km = _haversine(volunteer.lat, volunteer.lng, opp.lat, opp.lng)  # type: ignore[arg-type]
        label = _geo_distance_label(km)
        reasons.append(label)
        details.append(ReasonDetail(type="geo_distance", label=label, km=round(km, 1)))
    elif (
        volunteer.city
        and opp.city
        and volunteer.city.lower() == opp.city.lower()
    ):
        label = f"Ваш город: {volunteer.city}"
        reasons.append(label)
        details.append(ReasonDetail(type="city", label=label))

    # Review affinity
    if review_affinity is not None and review_affinity > 0.3:
        pct = int(round(review_affinity * 100))
        label = "Волонтёры с вашим опытом высоко оценили эту инициативу"
        reasons.append(label)
        details.append(
            ReasonDetail(type="review_affinity", label=label, similarity_pct=pct)
        )

    if not reasons:
        label = "Инициатива соответствует вашему профилю"
        reasons.append(label)
        details.append(ReasonDetail(type="default", label=label))

    reserved_reasons = []
    if cf_engine_reason:
        reserved_reasons.append(cf_engine_reason)
    if rerank_applied:
        reserved_reasons.append("reranked_by_cross_encoder")
    reserved_reasons.append(f"engine:{semantic_engine}")
    reasons = [reason for reason in reasons if reason not in reserved_reasons]
    reasons = reasons[: max(0, 4 - len(reserved_reasons))] + reserved_reasons

    # Algorithm label
    if "cf" in algorithms_used and "bert" in algorithms_used:
        algorithm = "hybrid"
    elif "cf" in algorithms_used:
        algorithm = "cf_only"
    elif "bert" in algorithms_used:
        algorithm = "bert_only"
    else:
        algorithm = "rules_only"

    return reasons[:4], algorithm, details[:4]


# ── Main entry point ───────────────────────────────────────

def hybrid_recommend(
    volunteer: VolunteerProfile,
    opportunities: list[OpportunityItem],
    interactions: list[InteractionRecord],
    top_n: int = 10,
    weights: dict | None = None,
    volunteer_review_texts: list[str] | None = None,
    opportunity_review_map: dict[str, list[str]] | None = None,
) -> list[HybridScore]:
    """
    Hybrid recommendation combining BERT + CF + Rules.

    Steps:
    1. BERT semantic similarity scores
    2. CF collaborative scores (if interactions available)
    3. Rule-based scores (Haversine geo + categories)
    4. Review affinity (TF-IDF cosine between volunteer/opp reviews)
    5. Weighted combination → ranked results with explanations
    """
    if not opportunities:
        return []

    vol_reviews = volunteer_review_texts or []
    opp_reviews_map = opportunity_review_map or {}

    w = weights or {"bert": 0.4, "cf": 0.4, "rules": 0.2}
    cf_reason: str | None = None
    cf_engine: str | None = None

    # ── Step 1: BERT scores ───────────────────────────────────
    bert_results = bert_recommend(
        volunteer, opportunities, top_n=len(opportunities)
    )
    semantic_engine = _semantic_engine_from_results(bert_results)
    bert_map: dict[str, float] = {
        r.opportunityId: r.score for r in bert_results
    }

    opp_by_id = {opp.id: opp for opp in opportunities}
    candidate_opportunities = opportunities
    rerank_scores: dict[str, float] = {}
    rerank_applied = False

    rerank_top_k = max(0, _env_int("RERANK_TOP_K", DEFAULT_RERANK_TOP_K))
    if rerank_top_k > 0 and bert_results:
        rerank_candidates = []
        for result in bert_results[:rerank_top_k]:
            opp = opp_by_id.get(result.opportunityId)
            if opp is None:
                continue
            rerank_candidates.append(
                {
                    "id": opp.id,
                    "text": _build_rerank_candidate_text(opp),
                    "score": result.score,
                }
            )

        reranked = Reranker().rerank(
            _build_rerank_query(volunteer),
            rerank_candidates,
            top_k=rerank_top_k,
        )
        if reranked:
            valid_reranked = [
                candidate
                for candidate in reranked
                if (
                    "id" in candidate
                    and "rerank_score" in candidate
                    and str(candidate.get("id")) in opp_by_id
                )
            ]
            if valid_reranked:
                rerank_applied = True
                rerank_scores = {
                    str(candidate["id"]): float(candidate["rerank_score"])
                    for candidate in valid_reranked
                }
                candidate_opportunities = [
                    opp_by_id[str(candidate["id"])]
                    for candidate in valid_reranked
                ]

    # ── Step 2: CF scores ─────────────────────────────────────
    cf_map: dict[str, CFScore] = {}
    if interactions:
        opp_ids = [o.id for o in opportunities]
        cf_result = _cf.recommend(
            target_user_id=volunteer.userId,
            interactions=interactions,
            candidate_opp_ids=opp_ids,
            top_n=len(opportunities),
            volunteer=volunteer,
            opportunities=opportunities,
        )
        cf_results = cf_result.scores
        cf_map = {r.opportunityId: r for r in cf_results}
        if cf_map and cf_result.engine in {CF_ENGINE_LIGHTFM, CF_ENGINE_LEGACY}:
            cf_engine = cf_result.engine
            cf_reason = f"cf_{cf_result.engine}"
        else:
            cf_reason = "cf_skipped"
        logger.info(
            "CF engine=%s status=%s generated %d scores from %d interactions",
            cf_result.engine,
            cf_result.status,
            len(cf_map),
            len(interactions),
        )
    else:
        logger.info(
            "CF skipped: no interactions. Using BERT+rules only.",
            len(interactions),
        )

    # ── Step 3: Combine scores ────────────────────────────────
    results = []
    for opp in candidate_opportunities:
        bert_score = bert_map.get(opp.id, 0.0)
        cf_item = cf_map.get(opp.id)
        cf_score_val = cf_item.score if cf_item else 0.0
        rule = _rule_score(volunteer, opp)

        rerank_score = rerank_scores.get(opp.id) if rerank_applied else None
        if rerank_applied and rerank_score is not None:
            final = 0.5 * rerank_score + 0.3 * cf_score_val + 0.2 * rule
        elif cf_item is not None and cf_score_val > 0:
            final = (
                w["bert"] * bert_score
                + w["cf"] * cf_score_val
                + w["rules"] * rule
            )
        else:
            final = (
                (w["bert"] + w["cf"] * 0.5) * bert_score
                + (w["rules"] + w["cf"] * 0.5) * rule
            )

        # Review affinity bonus (small additive boost, max +0.05)
        opp_texts = opp_reviews_map.get(opp.id, [])
        affinity = _compute_review_affinity(vol_reviews, opp_texts)
        if not rerank_applied and affinity is not None and affinity > 0.3:
            final += min(0.05, affinity * 0.1)

        final = float(round(min(1.0, final), 4))

        reasons, algorithm, reason_details = _build_hybrid_reasons(
            volunteer,
            opp,
            bert_score if bert_score > 0 else None,
            cf_item,
            rule,
            final,
            review_affinity=affinity,
            semantic_engine=semantic_engine,
            rerank_applied=rerank_applied,
            cf_engine_reason=cf_reason,
        )

        rounded_cf_score = round(cf_score_val, 4) if cf_item is not None else None
        results.append(
            HybridScore(
                opportunityId=opp.id,
                title=opp.title,
                finalScore=final,
                bertScore=round(bert_score, 4),
                cfScore=rounded_cf_score,
                cf_engine=cf_engine if cf_item is not None else None,
                cf_score=rounded_cf_score,
                ruleScore=round(rule, 4),
                rerank_applied=rerank_applied,
                rerank_score=round(rerank_score, 4) if rerank_score is not None else None,
                reasons=reasons,
                reasonDetails=reason_details,
                algorithm=algorithm,
            )
        )

    results.sort(key=lambda x: x.finalScore, reverse=True)
    return results[:top_n]
