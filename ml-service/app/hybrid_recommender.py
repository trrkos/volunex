import logging
from .models import (
    VolunteerProfile,
    OpportunityItem,
    InteractionRecord,
    HybridScore,
    CFScore,
)
from .recommender import recommend as bert_recommend
from .collaborative_filter import CollaborativeFilter

logger = logging.getLogger(__name__)

# Singleton CF instance
_cf = CollaborativeFilter(n_factors=20)


def _rule_score(
    volunteer: VolunteerProfile,
    opp: OpportunityItem,
) -> float:
    """Rule-based score: city match + category overlap."""
    score = 0.0

    if (
        volunteer.city
        and opp.city
        and volunteer.city.lower() == opp.city.lower()
    ):
        score += 0.5

    vol_cats = set(c.lower() for c in volunteer.categories)
    opp_cats = set(c.lower() for c in opp.categories)
    overlap = len(vol_cats & opp_cats)
    if overlap > 0:
        score += min(0.5, overlap * 0.25)

    return min(1.0, score)


def _build_hybrid_reasons(
    volunteer: VolunteerProfile,
    opp: OpportunityItem,
    bert_score: float | None,
    cf_score: CFScore | None,
    rule_score: float,
    final_score: float,
) -> tuple[list[str], str]:
    """Build explanations and determine algorithm label."""
    reasons = []
    algorithms_used = []

    # CF reasons
    if cf_score and cf_score.score > 0.1:
        algorithms_used.append("cf")
        if cf_score.confidence == "high":
            reasons.append(
                f"Похожие волонтёры ({cf_score.similarUsers}+ чел.) "
                "активно участвовали в этой инициативе"
            )
        elif cf_score.confidence == "medium":
            reasons.append(
                "Волонтёры с похожим профилем выбирали эту инициативу"
            )
        else:
            reasons.append(
                "Коллаборативная фильтрация выявила интерес"
            )

    # BERT reasons
    if bert_score is not None and bert_score > 0.3:
        algorithms_used.append("bert")
        if bert_score >= 0.7:
            reasons.append(
                "Нейросеть определила высокое семантическое "
                "сходство с вашим профилем"
            )
        elif bert_score >= 0.5:
            reasons.append(
                "Смысловое соответствие профиля и инициативы "
                "по оценке нейросети"
            )

    # Rule-based reasons
    vol_cats = set(c.lower() for c in volunteer.categories)
    opp_cats = set(c.lower() for c in opp.categories)
    matching = vol_cats & opp_cats
    if matching:
        reasons.append(
            f"Совпадение по направлениям: {', '.join(matching)}"
        )

    if (
        volunteer.city
        and opp.city
        and volunteer.city.lower() == opp.city.lower()
    ):
        reasons.append(f"Ваш город: {volunteer.city}")

    if not reasons:
        reasons.append(
            "Инициатива соответствует вашему профилю"
        )

    # Determine algorithm label
    if "cf" in algorithms_used and "bert" in algorithms_used:
        algorithm = "hybrid"
    elif "cf" in algorithms_used:
        algorithm = "cf_only"
    elif "bert" in algorithms_used:
        algorithm = "bert_only"
    else:
        algorithm = "rules_only"

    return reasons[:3], algorithm


def hybrid_recommend(
    volunteer: VolunteerProfile,
    opportunities: list[OpportunityItem],
    interactions: list[InteractionRecord],
    top_n: int = 10,
    weights: dict | None = None,
) -> list[HybridScore]:
    """
    Hybrid recommendation combining BERT + CF + Rules.

    Steps:
    1. Get BERT semantic similarity scores
    2. Get CF collaborative scores (if interactions available)
    3. Compute rule-based scores
    4. Weighted combination
    5. Return ranked results with explanations
    """
    if not opportunities:
        return []

    w = weights or {"bert": 0.4, "cf": 0.4, "rules": 0.2}

    cf_available = len(interactions) >= 10  # min interactions for CF

    # ── Step 1: BERT scores ───────────────────────────────────
    bert_results = bert_recommend(
        volunteer, opportunities, top_n=len(opportunities)
    )
    bert_map: dict[str, float] = {
        r.opportunityId: r.score for r in bert_results
    }

    # ── Step 2: CF scores ─────────────────────────────────────
    cf_map: dict[str, CFScore] = {}
    if cf_available:
        opp_ids = [o.id for o in opportunities]
        cf_results = _cf.recommend(
            target_user_id=volunteer.userId,
            interactions=interactions,
            candidate_opp_ids=opp_ids,
            top_n=len(opportunities),
        )
        cf_map = {r.opportunityId: r for r in cf_results}
        logger.info(
            "CF generated %d scores from %d interactions",
            len(cf_map),
            len(interactions),
        )
    else:
        logger.info(
            "CF skipped: only %d interactions (need 10+). "
            "Using BERT+rules only.",
            len(interactions),
        )

    # ── Step 3: Combine scores ────────────────────────────────
    results = []
    for opp in opportunities:
        bert_score = bert_map.get(opp.id, 0.0)
        cf_item = cf_map.get(opp.id)
        cf_score_val = cf_item.score if cf_item else 0.0
        rule_score = _rule_score(volunteer, opp)

        if cf_available and cf_score_val > 0:
            # Full hybrid
            final = (
                w["bert"] * bert_score
                + w["cf"] * cf_score_val
                + w["rules"] * rule_score
            )
        else:
            # No CF — rebalance weights between BERT and rules
            final = (
                (w["bert"] + w["cf"] * 0.5) * bert_score
                + (w["rules"] + w["cf"] * 0.5) * rule_score
            )

        final = float(round(min(1.0, final), 4))

        reasons, algorithm = _build_hybrid_reasons(
            volunteer,
            opp,
            bert_score if bert_score > 0 else None,
            cf_item,
            rule_score,
            final,
        )

        results.append(
            HybridScore(
                opportunityId=opp.id,
                title=opp.title,
                finalScore=final,
                bertScore=round(bert_score, 4),
                cfScore=round(cf_score_val, 4) if cf_available else None,
                ruleScore=round(rule_score, 4),
                reasons=reasons,
                algorithm=algorithm,
            )
        )

    results.sort(key=lambda x: x.finalScore, reverse=True)
    return results[:top_n]
