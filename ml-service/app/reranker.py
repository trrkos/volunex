from __future__ import annotations

import logging
import math
import os
from threading import Lock
from typing import Any

import numpy as np

logger = logging.getLogger(__name__)

DEFAULT_RERANKER_MODEL = "cross-encoder/mmarco-mMiniLMv2-L12-H384-v1"


def _env_bool(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


class Reranker:
    _instance: "Reranker | None" = None
    _instance_lock = Lock()

    def __new__(cls) -> "Reranker":
        with cls._instance_lock:
            if cls._instance is None:
                cls._instance = super().__new__(cls)
                cls._instance._model = None
                cls._instance._loaded_model_name = None
                cls._instance._load_error = None
                cls._instance._load_error_model_name = None
                cls._instance._load_lock = Lock()
        return cls._instance

    @property
    def enabled(self) -> bool:
        return _env_bool("ENABLE_RERANKER", True)

    @property
    def model_name(self) -> str:
        return os.getenv("RERANKER_MODEL", DEFAULT_RERANKER_MODEL)

    def _load_model(self):
        if not self.enabled:
            return None

        model_name = self.model_name
        if self._model is not None and self._loaded_model_name == model_name:
            return self._model
        if (
            self._load_error is not None
            and self._load_error_model_name == model_name
        ):
            return None

        with self._load_lock:
            if self._model is not None and self._loaded_model_name == model_name:
                return self._model
            if (
                self._load_error is not None
                and self._load_error_model_name == model_name
            ):
                return None

            try:
                from sentence_transformers import CrossEncoder

                self._model = CrossEncoder(model_name, device="cpu")
                self._loaded_model_name = model_name
                self._load_error = None
                self._load_error_model_name = None
                logger.info("Cross-encoder reranker loaded: %s", model_name)
            except Exception as exc:
                self._model = None
                self._loaded_model_name = None
                self._load_error = exc
                self._load_error_model_name = model_name
                logger.exception("Failed to load cross-encoder reranker: %s", exc)
                return None

        return self._model

    @staticmethod
    def _normalize_score(value: Any) -> float:
        try:
            score = float(value)
        except (TypeError, ValueError):
            return 0.0

        if not math.isfinite(score):
            return 0.0
        if 0.0 <= score <= 1.0:
            return score
        if score <= -709:
            return 0.0
        if score >= 709:
            return 1.0
        return 1.0 / (1.0 + math.exp(-score))

    def rerank(
        self,
        query: str,
        candidates: list[dict],
        top_k: int = 10,
    ) -> list[dict] | None:
        if not candidates:
            return []
        if top_k <= 0:
            return []

        model = self._load_model()
        if model is None:
            return None

        selected = candidates[:top_k]
        pairs = [
            [(query or "").strip(), str(candidate.get("text") or "").strip()]
            for candidate in selected
        ]

        try:
            raw_scores = model.predict(
                pairs,
                batch_size=16,
                show_progress_bar=False,
            )
        except Exception as exc:
            logger.exception("Cross-encoder reranking failed: %s", exc)
            return None

        scores = np.asarray(raw_scores).reshape(-1)
        if scores.shape[0] != len(selected):
            logger.warning(
                "Cross-encoder returned %d scores for %d candidates",
                scores.shape[0],
                len(selected),
            )
            return None

        reranked = []
        for candidate, score in zip(selected, scores):
            item = dict(candidate)
            item["rerank_score"] = round(self._normalize_score(score), 4)
            reranked.append(item)

        reranked.sort(key=lambda item: item["rerank_score"], reverse=True)
        return reranked
