from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import numpy as np
from .models import (
    VolunteerProfile,
    OpportunityItem,
    RecommendationResult,
)

# Optional BERT: set USE_BERT=true and install torch, transformers
def _bert_similarities(volunteer_text: str, opp_texts: list[str]) -> np.ndarray | None:
    try:
        from .bert_embedder import is_available, embed
        if not is_available():
            return None
        corpus = [volunteer_text] + opp_texts
        emb = embed(corpus)
        if emb is None or len(emb) != len(corpus):
            return None
        vol_vec = emb[0:1]
        opp_matrix = emb[1:]
        return cosine_similarity(vol_vec, opp_matrix).flatten()
    except Exception:
        return None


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

    corpus = [volunteer_text] + opp_texts

    # handle edge case: empty volunteer profile
    if not volunteer_text.strip():
        return [
            RecommendationResult(
                opportunityId=o.id,
                score=0.5,
                reasons=["Заполните профиль для точных рекомендаций"],
            )
            for o in opportunities[:top_n]
        ]

    # Prefer BERT if USE_BERT=true and model is available
    similarities = _bert_similarities(volunteer_text, opp_texts)

    if similarities is None:
        vectorizer = TfidfVectorizer(
            min_df=1,
            ngram_range=(1, 2),
            sublinear_tf=True,
        )
        try:
            tfidf_matrix = vectorizer.fit_transform(corpus)
        except ValueError:
            return []
        volunteer_vec = tfidf_matrix[0]
        opp_matrix = tfidf_matrix[1:]
        similarities = cosine_similarity(volunteer_vec, opp_matrix).flatten()

    # city boost: +0.15 if cities match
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
        reasons = _build_reasons(volunteer, opp, score)
        results.append(
            RecommendationResult(
                opportunityId=opp.id,
                score=score,
                reasons=reasons,
            )
        )

    return results
