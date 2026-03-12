"""
Pytest configuration for ML service tests.
Mocks BERT to be unavailable so TF-IDF path is used (no torch/transformers required).
"""
import pytest


@pytest.fixture(autouse=True)
def mock_bert_unavailable(monkeypatch):
    """Force BERT path off so recommend/hybrid_recommend use TF-IDF."""
    try:
        import app.bert_embedder as be
        monkeypatch.setattr(be, "is_available", lambda: False)
    except ImportError:
        pass
