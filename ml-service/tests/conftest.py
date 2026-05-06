"""
Pytest configuration for ML service tests.
Mocks BERT to be unavailable so TF-IDF path is used (no torch/transformers required).
"""
import pytest


@pytest.fixture(autouse=True)
def mock_bert_unavailable(monkeypatch):
    """Keep unit tests on lightweight local fallback paths."""
    monkeypatch.setenv("ENABLE_RERANKER", "false")
    monkeypatch.setenv("ENABLE_NEURAL_SENTIMENT", "false")
    monkeypatch.setenv("CF_ENGINE", "auto")
    monkeypatch.setenv("LIGHTFM_MIN_INTERACTIONS", "20")
    monkeypatch.setenv("LIGHTFM_EPOCHS", "2")
    monkeypatch.setenv("LIGHTFM_NUM_COMPONENTS", "8")
    try:
        import app.bert_embedder as be
        monkeypatch.setattr(be, "is_available", lambda: False)
    except ImportError:
        pass
