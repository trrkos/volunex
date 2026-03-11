from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import numpy as np
from .models import OpportunityItem, CandidateProfile, MatchResult


def _build_candidate_text(c: CandidateProfile) -> str:
    parts = []
    if c.city:
        parts.append(c.city)
    parts.extend(c.categories)
    parts.extend(c.skills)
    if c.bio:
        parts.append(c.bio)
    return " ".join(parts).lower().strip()


def _build_opportunity_text(o: OpportunityItem) -> str:
    parts = [o.title, o.description]
    if o.city:
        parts.append(o.city)
    parts.extend(o.categories)
    parts.extend(o.skills)
    return " ".join(parts).lower().strip()


def _build_match_reasons(
    candidate: CandidateProfile,
    opportunity: OpportunityItem,
    score: float,
) -> list[str]:
    reasons = []

    matching_cats = set(c.lower() for c in candidate.categories) & set(
        c.lower() for c in opportunity.categories
    )
    if matching_cats:
        reasons.append(f"Категории: {', '.join(matching_cats)}")

    matching_skills = set(s.lower() for s in candidate.skills) & set(
        s.lower() for s in opportunity.skills
    )
    if matching_skills:
        reasons.append(f"Навыки: {', '.join(matching_skills)}")

    if (
        candidate.city
        and opportunity.city
        and candidate.city.lower() == opportunity.city.lower()
    ):
        reasons.append(f"Город совпадает: {candidate.city}")

    if score >= 0.7:
        reasons.append("Высокое соответствие профилю инициативы")

    return reasons[:3] if reasons else ["Базовое соответствие"]


def match_candidates(
    opportunity: OpportunityItem,
    candidates: list[CandidateProfile],
) -> list[MatchResult]:
    if not candidates:
        return []

    opp_text = _build_opportunity_text(opportunity)
    candidate_texts = [_build_candidate_text(c) for c in candidates]

    corpus = [opp_text] + candidate_texts

    vectorizer = TfidfVectorizer(min_df=1, ngram_range=(1, 2), sublinear_tf=True)
    try:
        tfidf_matrix = vectorizer.fit_transform(corpus)
    except ValueError:
        return []

    opp_vec = tfidf_matrix[0]
    candidate_matrix = tfidf_matrix[1:]
    similarities = cosine_similarity(opp_vec, candidate_matrix).flatten()

    # city boost
    for i, c in enumerate(candidates):
        if (
            c.city
            and opportunity.city
            and c.city.lower() == opportunity.city.lower()
        ):
            similarities[i] = min(1.0, similarities[i] + 0.15)

    sorted_indices = np.argsort(similarities)[::-1]

    results = []
    for idx in sorted_indices:
        c = candidates[idx]
        score = float(round(similarities[idx], 4))
        reasons = _build_match_reasons(c, opportunity, score)
        results.append(
            MatchResult(
                applicationId=c.applicationId,
                userId=c.userId,
                score=score,
                reasons=reasons,
            )
        )

    return results
