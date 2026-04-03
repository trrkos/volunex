"""
RAG-style natural language search over opportunities.

Uses TF-IDF (default) or BERT embeddings (USE_BERT=true) to compute cosine
similarity between the query and the combined text of each opportunity,
then returns top-N results sorted by score desc.
"""

import logging
import os
from typing import Any

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

logger = logging.getLogger(__name__)


def _build_corpus(opportunities: list[dict]) -> list[str]:
    texts = []
    for opp in opportunities:
        title = opp.get("title", "")
        desc = opp.get("description", "")
        cats = " ".join(opp.get("categories", []))
        skills = " ".join(opp.get("skills", []))
        city = opp.get("city", "")
        texts.append(f"{title} {desc} {cats} {skills} {city}")
    return texts


def _tfidf_search(query: str, corpus: list[str]) -> np.ndarray:
    vectorizer = TfidfVectorizer(min_df=1, ngram_range=(1, 2))
    docs = [query] + corpus
    tfidf = vectorizer.fit_transform(docs)
    query_vec = tfidf[0]
    corpus_vecs = tfidf[1:]
    scores = cosine_similarity(query_vec, corpus_vecs)[0]
    return scores


def _bert_search(query: str, corpus: list[str]) -> np.ndarray:
    """Compute BERT-based cosine similarity; falls back to TF-IDF on any error."""
    try:
        from .bert_embedder import embed  # imported here to avoid load at module init

        all_texts = [query] + corpus
        embeddings = embed(all_texts)
        if embeddings is None:
            raise RuntimeError("BERT embed returned None")
        query_emb = embeddings[0:1]
        corpus_embs = embeddings[1:]
        scores = cosine_similarity(query_emb, corpus_embs)[0]
        return scores
    except Exception as exc:
        logger.warning("BERT search failed, falling back to TF-IDF: %s", exc)
        return _tfidf_search(query, corpus)


def natural_search(
    query: str,
    opportunities: list[dict[str, Any]],
    top_n: int = 10,
) -> list[dict[str, Any]]:
    """
    Perform natural language search over a list of opportunities.

    Args:
        query: Free-text search query (any language).
        opportunities: List of opportunity dicts with id, title, description, etc.
        top_n: Number of top results to return.

    Returns:
        List of dicts with 'opportunityId', 'score', 'title', sorted by score desc.
    """
    if not opportunities or not query.strip():
        return []

    corpus = _build_corpus(opportunities)

    use_bert = os.getenv("USE_BERT", "false").lower() not in ("0", "false", "no", "off")
    if use_bert:
        try:
            from .bert_embedder import is_available
            use_bert = is_available()
        except Exception:
            use_bert = False

    scores = _bert_search(query, corpus) if use_bert else _tfidf_search(query, corpus)

    indexed = sorted(enumerate(scores), key=lambda x: x[1], reverse=True)
    results = []
    for idx, score in indexed[:top_n]:
        if score <= 0.0:
            continue
        opp = opportunities[idx]
        results.append(
            {
                "opportunityId": opp.get("id", ""),
                "score": round(float(score), 4),
                "title": opp.get("title", ""),
                "algorithm": "bert" if use_bert else "tfidf",
            }
        )
    return results
