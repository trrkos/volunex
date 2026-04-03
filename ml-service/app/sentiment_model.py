"""
Optional sentiment classifier using blanchefort/rubert-tiny-sentiment.

Loaded lazily only when USE_SENTIMENT_MODEL=true.
Falls back gracefully if the model is unavailable or the flag is not set.
"""

import os
import logging
from typing import Optional

logger = logging.getLogger(__name__)

_USE_MODEL = os.getenv("USE_SENTIMENT_MODEL", "false").lower() == "true"
_pipeline = None
_load_attempted = False


def _load_pipeline():
    global _pipeline, _load_attempted
    if _load_attempted:
        return _pipeline
    _load_attempted = True
    try:
        from transformers import pipeline  # type: ignore
        logger.info("Loading blanchefort/rubert-tiny-sentiment …")
        _pipeline = pipeline(
            "text-classification",
            model="blanchefort/rubert-tiny-sentiment",
            top_k=None,
        )
        logger.info("Sentiment model loaded successfully.")
    except Exception as exc:
        logger.warning("Could not load sentiment model: %s. Using lexicon fallback.", exc)
        _pipeline = None
    return _pipeline


def classify(text: str) -> Optional[dict]:
    """
    Classify text sentiment using the transformer model.

    Returns dict with keys 'label' and 'score', or None if unavailable.
    Labels: POSITIVE, NEUTRAL, NEGATIVE (mapped from model output).
    """
    if not _USE_MODEL:
        return None

    pipe = _load_pipeline()
    if pipe is None:
        return None

    try:
        result = pipe(text[:512])
        # result is list of list of dicts when top_k=None
        scores = result[0] if isinstance(result[0], list) else result
        best = max(scores, key=lambda x: x["score"])
        label = best["label"].upper()
        # Normalize label to match internal format
        if "POS" in label:
            normalized = "positive"
        elif "NEG" in label:
            normalized = "negative"
        else:
            normalized = "neutral"
        return {"label": normalized, "score": float(best["score"])}
    except Exception as exc:
        logger.warning("Sentiment model inference failed: %s", exc)
        return None
