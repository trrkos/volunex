import logging

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from .models import (
    OpportunityItem,
    RecommendationResult,
    VolunteerProfile,
)

logger = logging.getLogger(__name__)

E5_PRECOMPUTED = "e5_precomputed"
E5_RUNTIME = "e5_runtime"
TFIDF_FALLBACK = "tfidf_fallback"
EMBEDDING_DIMENSIONS = 768


def _as_embedding(value: list[float] | None) -> np.ndarray | None:
    if value is None:
        return None
    try:
        arr = np.asarray(value, dtype=np.float32)
    except (TypeError, ValueError):
        return None
    if arr.ndim != 1 or arr.shape[0] != EMBEDDING_DIMENSIONS:
        return None
    if not np.isfinite(arr).all():
        return None
    return arr


def _clip_cosine(similarities: np.ndarray) -> np.ndarray:
    return np.clip(np.asarray(similarities, dtype=np.float32), 0.0, 1.0)


def _precomputed_similarities(
    volunteer: VolunteerProfile,
    opportunities: list[OpportunityItem],
) -> np.ndarray | None:
    volunteer_vec = _as_embedding(volunteer.embedding)
    if volunteer_vec is None:
        return None

    opp_vecs: list[np.ndarray] = []
    for opp in opportunities:
        opp_vec = _as_embedding(opp.embedding)
        if opp_vec is None:
            return None
        opp_vecs.append(opp_vec)

    try:
        sims = cosine_similarity(volunteer_vec.reshape(1, -1), np.vstack(opp_vecs)).flatten()
        return _clip_cosine(sims)
    except Exception as exc:
        logger.warning("Precomputed E5 similarity failed: %s", exc)
        return None


def _runtime_e5_similarities(volunteer_text: str, opp_texts: list[str]) -> np.ndarray | None:
    try:
        from .embedder import Embedder

        embedder = Embedder()
        volunteer_vec = embedder.embed_texts([volunteer_text], type="query")
        opp_matrix = embedder.embed_texts(opp_texts, type="passage")
        if volunteer_vec is None or opp_matrix is None:
            return None
        if volunteer_vec.shape[0] != 1 or opp_matrix.shape[0] != len(opp_texts):
            return None
        sims = cosine_similarity(volunteer_vec, opp_matrix).flatten()
        return _clip_cosine(sims)
    except Exception as exc:
        logger.warning("Runtime E5 similarity failed: %s", exc)
        return None


def _tfidf_similarities(corpus: list[str]) -> np.ndarray | None:
    vectorizer = TfidfVectorizer(
        min_df=1,
        ngram_range=(1, 2),
        sublinear_tf=True,
    )
    try:
        tfidf_matrix = vectorizer.fit_transform(corpus)
    except ValueError:
        return None
    volunteer_vec = tfidf_matrix[0]
    opp_matrix = tfidf_matrix[1:]
    return cosine_similarity(volunteer_vec, opp_matrix).flatten()


def _semantic_similarities(
    volunteer: VolunteerProfile,
    opportunities: list[OpportunityItem],
    volunteer_text: str,
    opp_texts: list[str],
) -> tuple[np.ndarray | None, str]:
    similarities = _precomputed_similarities(volunteer, opportunities)
    if similarities is not None:
        return similarities, E5_PRECOMPUTED

    similarities = _runtime_e5_similarities(volunteer_text, opp_texts)
    if similarities is not None:
        return similarities, E5_RUNTIME

    similarities = _tfidf_similarities([volunteer_text] + opp_texts)
    return similarities, TFIDF_FALLBACK


def _with_engine_reason(reasons: list[str], engine: str) -> list[str]:
    engine_reason = f"engine:{engine}"
    if engine_reason in reasons:
        return reasons
    if len(reasons) >= 3:
        return reasons[:2] + [engine_reason]
    return reasons + [engine_reason]


def _build_volunteer_text(v: VolunteerProfile) -> str:
    parts = []
    if v.city:
        parts.append(v.city)
    parts.extend(v.categories)
    parts.extend(v.skills)
    if v.bio:
        parts.append(v.bio)
    return " ".join(parts).lower().strip()


def _build_opportunity_text(o: OpportunityItem) -> str:
    parts = [o.title, o.description]
    if o.city:
        parts.append(o.city)
    parts.extend(o.categories)
    parts.extend(o.skills)
    return " ".join(parts).lower().strip()


def _build_reasons(
    volunteer: VolunteerProfile,
    opportunity: OpportunityItem,
    score: float,
) -> list[str]:
    reasons = []

    matching_cats = set(c.lower() for c in volunteer.categories) & set(
        c.lower() for c in opportunity.categories
    )
    if matching_cats:
        reasons.append(f"Совпадение по категориям: {', '.join(matching_cats)}")

    matching_skills = set(s.lower() for s in volunteer.skills) & set(
        s.lower() for s in opportunity.skills
    )
    if matching_skills:
        reasons.append(f"Совпадение по навыкам: {', '.join(matching_skills)}")

    if (
        volunteer.city
        and opportunity.city
        and volunteer.city.lower() == opportunity.city.lower()
    ):
        reasons.append(f"Ваш город: {volunteer.city}")

    if score >= 0.7:
        reasons.append("Высокое текстовое сходство с вашим профилем")
    elif score >= 0.4:
        reasons.append("Частичное сходство с вашим профилем")

    return reasons[:3] if reasons else ["Подходит по общим параметрам"]


def recommend(
    volunteer: VolunteerProfile,
    opportunities: list[OpportunityItem],
    top_n: int = 10,
) -> list[RecommendationResult]:
    if not opportunities:
        return []

    volunteer_text = _build_volunteer_text(volunteer)
    opp_texts = [_build_opportunity_text(o) for o in opportunities]

    if not volunteer_text.strip():
        return [
            RecommendationResult(
                opportunityId=o.id,
                score=0.5,
                reasons=[
                    "Заполните профиль для точных рекомендаций",
                    f"engine:{TFIDF_FALLBACK}",
                ],
            )
            for o in opportunities[:top_n]
        ]

    similarities, engine = _semantic_similarities(
        volunteer,
        opportunities,
        volunteer_text,
        opp_texts,
    )
    if similarities is None:
        return []

    for i, opp in enumerate(opportunities):
        if (
            volunteer.city
            and opp.city
            and volunteer.city.lower() == opp.city.lower()
        ):
            similarities[i] = min(1.0, similarities[i] + 0.15)

    top_indices = np.argsort(similarities)[::-1][:top_n]

    results = []
    for idx in top_indices:
        opp = opportunities[idx]
        score = float(round(similarities[idx], 4))
        reasons = _with_engine_reason(_build_reasons(volunteer, opp, score), engine)
        results.append(
            RecommendationResult(
                opportunityId=opp.id,
                score=score,
                reasons=reasons,
            )
        )

    return results
