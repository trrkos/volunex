"""
Pretrained neural sentiment analyzer for Russian review text.

The model is loaded lazily and runs on CPU. Failures are contained so the
lexicon analyzer can remain the reliable fallback path.
"""

from __future__ import annotations

import logging
import os
from typing import Any

logger = logging.getLogger(__name__)

DEFAULT_SENTIMENT_MODEL = "cointegrated/rubert-tiny-sentiment-balanced"


class NeuralSentimentAnalyzer:
    """Lazy CPU text-classification wrapper for pretrained sentiment models."""

    def __init__(self, model_name: str | None = None) -> None:
        self.model_name = model_name or os.getenv("SENTIMENT_MODEL", DEFAULT_SENTIMENT_MODEL)
        self._pipeline: Any | None = None
        self._load_attempted = False

    def analyze(self, text: str) -> dict | None:
        if not text or not text.strip():
            return None

        pipe = self._load_pipeline()
        if pipe is None:
            return None

        try:
            output = pipe(text.strip()[:512], truncation=True)
            best = self._best_result(output)
            if not best:
                logger.warning("Neural sentiment returned an empty result")
                return None

            raw_label = str(best.get("label", ""))
            label = self._normalize_label(raw_label)
            if label is None:
                logger.warning("Unknown neural sentiment label: %s", raw_label)
                return None

            score = self._clamp_score(best.get("score", 0.0))
            return {
                "label": label,
                "score": score,
                "raw_label": raw_label,
                "model": self.model_name,
            }
        except Exception as exc:
            logger.error("Neural sentiment inference failed: %s", exc)
            return None

    def _load_pipeline(self) -> Any | None:
        if self._load_attempted:
            return self._pipeline

        self._load_attempted = True
        try:
            from transformers import pipeline  # type: ignore

            logger.info("Loading neural sentiment model %s on CPU", self.model_name)
            self._pipeline = pipeline(
                "text-classification",
                model=self.model_name,
                device=-1,
                top_k=None,
            )
            logger.info("Neural sentiment model loaded successfully")
        except Exception as exc:
            logger.warning("Could not load neural sentiment model: %s", exc)
            self._pipeline = None
        return self._pipeline

    @staticmethod
    def _best_result(output: Any) -> dict | None:
        scores = output
        if isinstance(scores, list) and scores and isinstance(scores[0], list):
            scores = scores[0]
        if isinstance(scores, dict):
            return scores
        if isinstance(scores, list) and scores:
            return max(scores, key=lambda item: float(item.get("score", 0.0)))
        return None

    @staticmethod
    def _normalize_label(raw_label: str) -> str | None:
        label = raw_label.strip().lower()
        label_map = {
            "negative": "negative",
            "neutral": "neutral",
            "positive": "positive",
            "label_0": "negative",
            "label_1": "neutral",
            "label_2": "positive",
        }
        if label in label_map:
            return label_map[label]
        if "neg" in label or "negative" in label:
            return "negative"
        if "neu" in label or "neutral" in label:
            return "neutral"
        if "pos" in label or "positive" in label:
            return "positive"
        return None

    @staticmethod
    def _clamp_score(value: Any) -> float:
        try:
            score = float(value)
        except (TypeError, ValueError):
            score = 0.0
        return round(min(1.0, max(0.0, score)), 4)


_analyzer: NeuralSentimentAnalyzer | None = None


def get_neural_sentiment_analyzer() -> NeuralSentimentAnalyzer:
    global _analyzer
    if _analyzer is None:
        _analyzer = NeuralSentimentAnalyzer()
    return _analyzer
