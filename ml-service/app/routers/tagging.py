"""
POST /opportunities/suggest-tags

TF-IDF based auto-tagging: find similar existing opportunities via cosine
similarity, then vote on categories, extract tags via keyword dict, map SDGs,
and estimate time commitment.

The opportunity corpus is loaded from the DB at startup and cached for 1 hour.
Since this ML service is DB-agnostic, the corpus is provided by the NestJS
backend as an optional request field.  When omitted, a lightweight in-memory
stub is used so the endpoint stays functional in isolation.
"""

from __future__ import annotations

import os
import time
import logging
from collections import Counter
from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel, Field
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import numpy as np

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/opportunities", tags=["tagging"])

# ---------------------------------------------------------------------------
# Keyword dictionaries
# ---------------------------------------------------------------------------

TAG_KEYWORDS: dict[str, list[str]] = {
    "outdoor": ["park", "garden", "forest", "nature", "field", "river", "beach", "trail", "outdoor", "outside", "green", "лес", "парк", "природа", "улица", "пляж"],
    "physical": ["carry", "build", "clean", "manual", "lift", "dig", "plant", "repair", "construction", "нести", "строить", "убирать", "физическ", "ремонт", "посадить"],
    "remote": ["online", "remote", "virtual", "digital", "zoom", "internet", "video", "онлайн", "удалённо", "дистанционно", "виртуальн", "цифров"],
    "weekend": ["weekend", "saturday", "sunday", "выходн", "суббота", "воскресенье"],
    "children": ["kids", "children", "school", "youth", "teenager", "дети", "ребёнок", "школа", "молодёжь", "подростки", "детск"],
    "elderly": ["elderly", "senior", "aged", "grandparent", "пожилые", "пенсионер", "старшее поколение", "бабушки", "дедушки"],
    "animals": ["animal", "pet", "dog", "cat", "shelter", "wildlife", "животные", "собак", "кошк", "приют", "зверей"],
    "education": ["teach", "tutor", "lesson", "class", "learning", "mentor", "lecture", "обучение", "урок", "преподавать", "репетитор", "занятия"],
    "art": ["art", "music", "painting", "theater", "dance", "creative", "craft", "искусство", "музыка", "живопись", "театр", "танец", "творчество"],
    "ecology": ["ecology", "environment", "recycling", "pollution", "climate", "green", "экология", "окружающая среда", "переработка", "мусор", "климат"],
    "food": ["food", "meal", "hungry", "soup kitchen", "distribute", "еда", "питание", "голодающих", "обед", "раздача", "продукты"],
    "medical": ["medical", "health", "hospital", "nurse", "clinic", "medicine", "медицин", "здоровье", "больница", "клиника"],
    "homeless": ["homeless", "shelter", "street people", "бездомн", "ночлежка", "уличные"],
    "sport": ["sport", "run", "marathon", "race", "tournament", "спорт", "бег", "марафон", "соревнование", "турнир"],
    "culture": ["culture", "heritage", "museum", "history", "exhibition", "культура", "наследие", "музей", "история", "выставка"],
    "social": ["social", "community", "support", "volunteer", "социальн", "сообщество", "поддержка", "помощь"],
    "disability": ["disability", "disabled", "wheelchair", "handicap", "инвалид", "ограниченными возможностями", "коляска"],
    "refugee": ["refugee", "migrant", "asylum", "беженец", "мигрант", "переселенец"],
    "fundraising": ["donate", "fundraise", "collect", "charity", "пожертвование", "сбор средств", "благотворительность"],
    "translation": ["translate", "interpreter", "language", "перевод", "переводчик", "язык"],
}

SDG_KEYWORDS: dict[str, list[str]] = {
    "SDG 1": ["poverty", "poor", "бедность", "нищета"],
    "SDG 2": ["hunger", "food", "голод", "еда", "питание"],
    "SDG 3": ["health", "medical", "hospital", "здоровье", "медицин", "больниц"],
    "SDG 4": ["education", "school", "learn", "teach", "образование", "школа", "обучение"],
    "SDG 5": ["gender", "women", "girl", "equality", "гендер", "женщин", "девушки", "равенство"],
    "SDG 6": ["water", "sanitation", "вода", "санитария"],
    "SDG 8": ["work", "job", "employment", "труд", "работа", "занятость"],
    "SDG 10": ["inequality", "refugee", "migrant", "неравенство", "беженец", "мигрант"],
    "SDG 11": ["city", "urban", "community", "housing", "город", "сообщество", "жильё"],
    "SDG 13": ["climate", "environment", "ecology", "климат", "экология", "окружающая среда"],
    "SDG 15": ["forest", "nature", "wildlife", "animal", "лес", "природа", "животные"],
    "SDG 17": ["volunteer", "partnership", "волонтёр", "партнёрство"],
}

# Target audience inference from keywords
AUDIENCE_KEYWORDS: dict[str, list[str]] = {
    "families with children": ["children", "kids", "family", "school", "семья", "дети", "школа"],
    "elderly people": ["elderly", "senior", "aged", "пожилые", "пенсионер"],
    "youth": ["youth", "teenager", "student", "молодёжь", "студент", "подростки"],
    "all ages": ["everyone", "all", "any age", "любой", "все"],
    "professionals": ["medical", "nurse", "translate", "tech", "медицин", "переводчик"],
}

# ---------------------------------------------------------------------------
# TF-IDF corpus cache — suggest-tags (1 hour TTL)
# ---------------------------------------------------------------------------

_CACHE_TTL = 3600  # seconds

_corpus_texts: list[str] = []
_corpus_meta: list[dict[str, Any]] = []
_vectorizer: TfidfVectorizer | None = None
_tfidf_matrix = None  # type: ignore[assignment]
_cache_ts: float = 0.0


def _rebuild_cache(opportunities: list[dict[str, Any]]) -> None:
    global _corpus_texts, _corpus_meta, _vectorizer, _tfidf_matrix, _cache_ts

    _corpus_texts = [
        f"{o.get('title', '')} {o.get('description', '')}".strip()
        for o in opportunities
    ]
    _corpus_meta = list(opportunities)

    if not _corpus_texts:
        _vectorizer = None
        _tfidf_matrix = None
        _cache_ts = time.time()
        return

    vec = TfidfVectorizer(
        ngram_range=(1, 2),
        min_df=1,
        max_features=5000,
        sublinear_tf=True,
    )
    _tfidf_matrix = vec.fit_transform(_corpus_texts)
    _vectorizer = vec
    _cache_ts = time.time()
    logger.info("Tagging TF-IDF corpus rebuilt: %d docs", len(_corpus_texts))


def _ensure_cache(opportunities: list[dict[str, Any]]) -> None:
    if time.time() - _cache_ts > _CACHE_TTL or not _corpus_texts:
        _rebuild_cache(opportunities)


# ---------------------------------------------------------------------------
# TF-IDF corpus cache — find-similar (30 min TTL, separate state)
# ---------------------------------------------------------------------------

_SIM_CACHE_TTL = 1800  # 30 minutes

_sim_corpus_texts: list[str] = []
_sim_corpus_meta: list[dict[str, Any]] = []
_sim_vectorizer: TfidfVectorizer | None = None
_sim_tfidf_matrix = None  # type: ignore[assignment]
_sim_cache_ts: float = 0.0


def _rebuild_sim_cache(opportunities: list[dict[str, Any]]) -> None:
    global _sim_corpus_texts, _sim_corpus_meta, _sim_vectorizer, _sim_tfidf_matrix, _sim_cache_ts

    _sim_corpus_texts = [
        f"{o.get('title', '')} {o.get('description', '')}".strip()
        for o in opportunities
    ]
    _sim_corpus_meta = list(opportunities)

    if not _sim_corpus_texts:
        _sim_vectorizer = None
        _sim_tfidf_matrix = None
        _sim_cache_ts = time.time()
        return

    vec = TfidfVectorizer(
        ngram_range=(1, 2),
        min_df=1,
        max_features=5000,
        sublinear_tf=True,
    )
    _sim_tfidf_matrix = vec.fit_transform(_sim_corpus_texts)
    _sim_vectorizer = vec
    _sim_cache_ts = time.time()
    logger.info("Similarity TF-IDF corpus rebuilt: %d docs", len(_sim_corpus_texts))


def _ensure_sim_cache(opportunities: list[dict[str, Any]]) -> None:
    if time.time() - _sim_cache_ts > _SIM_CACHE_TTL or not _sim_corpus_texts:
        _rebuild_sim_cache(opportunities)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _text_lower(title: str, description: str) -> str:
    return f"{title} {description}".lower()


def _extract_tags(text: str) -> list[str]:
    found: list[str] = []
    for tag, kws in TAG_KEYWORDS.items():
        if any(kw in text for kw in kws):
            found.append(tag)
    return found


def _extract_sdg(text: str) -> list[str]:
    found: list[str] = []
    for sdg, kws in SDG_KEYWORDS.items():
        if any(kw in text for kw in kws):
            found.append(sdg)
    return found


def _infer_audience(text: str) -> str:
    for audience, kws in AUDIENCE_KEYWORDS.items():
        if any(kw in text for kw in kws):
            return audience
    return "general public"


def _infer_time_commitment(text: str) -> str:
    """
    Look for explicit hour/week numbers.
    <4h/week → low, 4-12h → medium, >12h → high.
    Fallback: weekend=low, project/month=high, else medium.
    """
    import re

    patterns = [
        r"(\d+)\s*(?:h|час|hour).*?(?:week|нед|неделю)",
        r"(\d+)\s*(?:hours?|часов?)\s+(?:per|в)\s+(?:week|нед)",
    ]
    for pat in patterns:
        m = re.search(pat, text)
        if m:
            hours = int(m.group(1))
            if hours < 4:
                return "low"
            elif hours <= 12:
                return "medium"
            else:
                return "high"

    if any(kw in text for kw in ["weekend", "суббот", "воскресен", "выходн"]):
        return "low"
    if any(kw in text for kw in ["month", "месяц", "long-term", "долгосрочн", "project", "проект"]):
        return "high"
    return "medium"


def _vote_categories(similar_opps: list[dict[str, Any]]) -> list[str]:
    """Majority vote on categories from top-N similar opportunities."""
    counter: Counter[str] = Counter()
    for opp in similar_opps:
        cat = opp.get("category") or opp.get("categories")
        if isinstance(cat, list):
            for c in cat:
                counter[c] += 1
        elif cat:
            counter[cat] += 1
    return [c for c, _ in counter.most_common(3)]


def _cosine_top_n(query_vec, n: int = 5) -> list[int]:
    if _tfidf_matrix is None:
        return []
    sims = cosine_similarity(query_vec, _tfidf_matrix).flatten()
    top_idx = np.argsort(sims)[::-1][:n]
    return [int(i) for i in top_idx if sims[i] > 0.01]


# ---------------------------------------------------------------------------
# Request / Response models
# ---------------------------------------------------------------------------

class SuggestTagsRequest(BaseModel):
    title: str
    description: str
    opportunities: list[dict[str, Any]] = Field(
        default_factory=list,
        description="Existing opportunities for TF-IDF corpus (provided by NestJS).",
    )


class SuggestTagsResponse(BaseModel):
    categories: list[str]
    tags: list[str]
    target_audience: str
    time_commitment: str
    confidence: float
    sdg_goals: list[str]


class SimilarItem(BaseModel):
    id: str
    title: str
    similarity: float
    category: str
    city: str
    date: str | None = None


class FindSimilarRequest(BaseModel):
    title: str
    description: str
    limit: int = Field(default=5, ge=1, le=20)
    opportunities: list[dict[str, Any]] = Field(
        default_factory=list,
        description="Corpus of existing opportunities (provided by NestJS).",
    )


class FindSimilarResponse(BaseModel):
    similar: list[SimilarItem]
    isDuplicate: bool


# ---------------------------------------------------------------------------
# Endpoint
# ---------------------------------------------------------------------------

@router.post("/suggest-tags", response_model=SuggestTagsResponse)
def suggest_tags(req: SuggestTagsRequest) -> SuggestTagsResponse:
    _ensure_cache(req.opportunities)

    text_lower = _text_lower(req.title, req.description)

    # --- Keyword-based extraction (works even without corpus) ---
    tags = _extract_tags(text_lower)
    sdg_goals = _extract_sdg(text_lower)
    target_audience = _infer_audience(text_lower)
    time_commitment = _infer_time_commitment(text_lower)

    # --- TF-IDF similarity → category voting ---
    categories: list[str] = []
    confidence = 0.0

    if _vectorizer is not None and _corpus_meta:
        try:
            query_vec = _vectorizer.transform([f"{req.title} {req.description}"])
            top_indices = _cosine_top_n(query_vec, n=5)
            similar_opps = [_corpus_meta[i] for i in top_indices]
            categories = _vote_categories(similar_opps)
            if top_indices and _tfidf_matrix is not None:
                sims = cosine_similarity(query_vec, _tfidf_matrix).flatten()
                confidence = float(round(float(np.mean(sims[top_indices[:3]])), 2))
        except Exception as exc:
            logger.warning("TF-IDF similarity failed: %s", exc)

    # Fallback: derive category from tags when corpus is absent
    if not categories:
        if "ecology" in tags or "outdoor" in tags:
            categories = ["Экология"]
        elif "children" in tags or "education" in tags:
            categories = ["Образование"]
        elif "animals" in tags:
            categories = ["Помощь животным"]
        elif "food" in tags or "social" in tags or "homeless" in tags:
            categories = ["Социальная помощь"]
        elif "art" in tags or "culture" in tags:
            categories = ["Культура"]
        elif "sport" in tags:
            categories = ["Спорт"]
        else:
            categories = ["Социальная помощь"]
        confidence = 0.5

    return SuggestTagsResponse(
        categories=categories,
        tags=tags,
        target_audience=target_audience,
        time_commitment=time_commitment,
        confidence=confidence,
        sdg_goals=sdg_goals,
    )


@router.post("/find-similar", response_model=FindSimilarResponse)
def find_similar(req: FindSimilarRequest) -> FindSimilarResponse:
    """
    POST /opportunities/find-similar

    Compute cosine similarity between the new opportunity (title + description)
    and the cached corpus.  Returns opportunities with similarity > 0.3, sorted
    descending.  isDuplicate is True when any similarity exceeds 0.8.
    """
    _ensure_sim_cache(req.opportunities)

    if _sim_vectorizer is None or _sim_tfidf_matrix is None or not _sim_corpus_meta:
        return FindSimilarResponse(similar=[], isDuplicate=False)

    try:
        query_text = f"{req.title} {req.description}"
        query_vec = _sim_vectorizer.transform([query_text])
        sims = cosine_similarity(query_vec, _sim_tfidf_matrix).flatten()

        results: list[SimilarItem] = []
        for idx in np.argsort(sims)[::-1]:
            score = float(sims[idx])
            if score < 0.3:
                break
            if len(results) >= req.limit:
                break
            meta = _sim_corpus_meta[idx]
            results.append(
                SimilarItem(
                    id=str(meta.get("id", "")),
                    title=str(meta.get("title", "")),
                    similarity=round(score, 3),
                    category=str(meta.get("category", "")),
                    city=str(meta.get("city") or meta.get("location") or ""),
                    date=meta.get("date") or None,
                )
            )

        is_duplicate = any(r.similarity > 0.8 for r in results)
        return FindSimilarResponse(similar=results, isDuplicate=is_duplicate)

    except Exception as exc:
        logger.warning("find-similar failed: %s", exc)
        return FindSimilarResponse(similar=[], isDuplicate=False)
