"""
Optional BERT-based text embeddings for semantic similarity.

Uses cointegrated/rubert-tiny2 (Russian BERT, ~12M params).
Enable via env: USE_BERT=true. Requires: pip install torch transformers.

Falls back to TF-IDF in recommender if this module is unavailable or disabled.
"""

import logging
from typing import Optional

import numpy as np

logger = logging.getLogger(__name__)

_model = None
_tokenizer = None
_BERT_MODEL = "cointegrated/rubert-tiny2"
_MAX_LENGTH = 256


def _lazy_load():
    global _model, _tokenizer
    if _model is not None:
        return True
    try:
        from transformers import AutoModel, AutoTokenizer
        import torch

        _tokenizer = AutoTokenizer.from_pretrained(_BERT_MODEL)
        _model = AutoModel.from_pretrained(_BERT_MODEL)
        _model.eval()
        logger.info("BERT model loaded: %s", _BERT_MODEL)
        return True
    except Exception as e:
        logger.warning("BERT not available: %s", e)
        return False


def is_available() -> bool:
    """Return True if BERT can be used. Default on; set USE_BERT=false to disable."""
    import os
    if os.getenv("USE_BERT", "true").lower() in ("0", "false", "no", "off"):
        return False
    return _lazy_load()


def embed(texts: list[str]) -> Optional[np.ndarray]:
    """
    Get BERT embeddings for a list of texts.
    Returns (n, dim) float32 array or None if unavailable.
    """
    if not texts:
        return None
    if not _lazy_load():
        return None
    try:
        import torch
        from torch.nn.functional import normalize

        encoded = _tokenizer(
            texts,
            padding=True,
            truncation=True,
            max_length=_MAX_LENGTH,
            return_tensors="pt",
        )
        with torch.no_grad():
            out = _model(**encoded)
        # Mean pooling over non-padding tokens
        mask = encoded["attention_mask"]
        last = out.last_hidden_state
        mask_expanded = mask.unsqueeze(-1).expand(last.size()).float()
        sum_emb = (last * mask_expanded).sum(dim=1)
        sum_mask = mask_expanded.sum(dim=1).clamp(min=1e-9)
        mean_pooled = sum_emb / sum_mask
        vecs = normalize(mean_pooled, p=2, dim=1)
        return vecs.numpy().astype(np.float32)
    except Exception as e:
        logger.warning("BERT embed failed: %s", e)
        return None
