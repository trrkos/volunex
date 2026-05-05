from __future__ import annotations

import logging
from threading import Lock
from typing import Literal

import numpy as np

logger = logging.getLogger(__name__)


class Embedder:
    _instance: "Embedder | None" = None
    _instance_lock = Lock()

    model_name = "intfloat/multilingual-e5-base"
    dimensions = 768

    def __new__(cls) -> "Embedder":
        with cls._instance_lock:
            if cls._instance is None:
                cls._instance = super().__new__(cls)
                cls._instance._model = None
                cls._instance._load_error = None
                cls._instance._load_lock = Lock()
        return cls._instance

    def _load_model(self):
        if self._model is not None:
            return self._model
        if self._load_error is not None:
            return None

        with self._load_lock:
            if self._model is not None:
                return self._model
            if self._load_error is not None:
                return None
            try:
                from sentence_transformers import SentenceTransformer

                self._model = SentenceTransformer(self.model_name)
                logger.info("E5 embedder loaded: %s", self.model_name)
            except Exception as exc:
                self._load_error = exc
                logger.exception("Failed to load E5 embedder: %s", exc)
                return None
        return self._model

    @staticmethod
    def _prefix_text(text: str, text_type: Literal["query", "passage"]) -> str:
        clean = (text or "").strip()
        prefix = f"{text_type}: "
        if clean.lower().startswith(prefix):
            return clean
        return f"{prefix}{clean}"

    def embed_texts(
        self,
        texts: list[str],
        type: Literal["query", "passage"],
    ) -> np.ndarray | None:
        if not texts:
            return np.empty((0, self.dimensions), dtype=np.float32)

        model = self._load_model()
        if model is None:
            return None

        try:
            prefixed = [self._prefix_text(text, type) for text in texts]
            embeddings = model.encode(
                prefixed,
                batch_size=32,
                convert_to_numpy=True,
                normalize_embeddings=True,
                show_progress_bar=False,
            )
            arr = np.asarray(embeddings, dtype=np.float32)
            if arr.ndim != 2 or arr.shape[1] != self.dimensions:
                logger.warning("Unexpected E5 embedding shape: %s", arr.shape)
                return None
            return arr
        except Exception as exc:
            logger.exception("E5 embedding failed: %s", exc)
            return None
