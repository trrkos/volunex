"""Unit tests for hybrid neural + lexicon sentiment orchestration."""

from fastapi.testclient import TestClient

from app.main import app
from app.sentiment_analyzer import HybridSentimentAnalyzer, SentimentResult


class FakeLexiconAnalyzer:
    def analyze(self, text: str | None, rating: int | None = None) -> SentimentResult:
        return SentimentResult(
            sentiment="neutral",
            score=0.5,
            confidence=0.7,
            emotions=["joy"],
            aspects={"team": "positive"},
            summary="lexicon summary",
        )

    def _build_summary(self, sentiment: str, score: float, emotions: list, aspects: dict) -> str:
        return f"{sentiment}:{score}:{len(emotions)}:{len(aspects)}"


class FakeNeuralAnalyzer:
    def __init__(self, result: dict | None) -> None:
        self.result = result
        self.called = False

    def analyze(self, text: str) -> dict | None:
        self.called = True
        return self.result


def test_hybrid_success_uses_neural_label_and_keeps_aspects(monkeypatch):
    monkeypatch.setenv("ENABLE_NEURAL_SENTIMENT", "true")
    neural = FakeNeuralAnalyzer(
        {
            "label": "positive",
            "score": 0.92,
            "raw_label": "positive",
            "model": "fake-model",
        }
    )
    analyzer = HybridSentimentAnalyzer(FakeLexiconAnalyzer(), neural)

    result = analyzer.analyze("good text", rating=5)

    assert result.sentiment == "positive"
    assert result.score == 0.96
    assert result.confidence == 0.92
    assert result.analysis_method == "hybrid_neural_lexicon"
    assert result.neural_label == "positive"
    assert result.neural_score == 0.92
    assert result.sentiment_model == "fake-model"
    assert result.aspects == {"team": "positive"}
    assert result.emotions == ["joy"]


def test_hybrid_failure_falls_back_to_lexicon_and_keeps_aspects(monkeypatch):
    monkeypatch.setenv("ENABLE_NEURAL_SENTIMENT", "true")
    analyzer = HybridSentimentAnalyzer(FakeLexiconAnalyzer(), FakeNeuralAnalyzer(None))

    result = analyzer.analyze("mixed text", rating=3)

    assert result.sentiment == "neutral"
    assert result.analysis_method == "lexicon_only"
    assert result.neural_label is None
    assert result.neural_score is None
    assert result.aspects == {"team": "positive"}
    assert result.emotions == ["joy"]


def test_hybrid_env_false_disables_neural_and_preserves_lexicon(monkeypatch):
    monkeypatch.setenv("ENABLE_NEURAL_SENTIMENT", "false")
    neural = FakeNeuralAnalyzer(
        {
            "label": "negative",
            "score": 0.99,
            "raw_label": "negative",
            "model": "fake-model",
        }
    )
    analyzer = HybridSentimentAnalyzer(FakeLexiconAnalyzer(), neural)

    result = analyzer.analyze("text", rating=3)

    assert neural.called is False
    assert result.analysis_method == "lexicon_only"
    assert result.sentiment == "neutral"
    assert result.neural_label is None
    assert result.aspects == {"team": "positive"}


def test_sentiment_endpoint_contract_keeps_legacy_fields(monkeypatch):
    monkeypatch.setenv("ENABLE_NEURAL_SENTIMENT", "false")
    client = TestClient(app)

    response = client.post(
        "/sentiment/analyze",
        json={"reviews": [{"text": "ordinary text", "rating": 3}]},
    )

    assert response.status_code == 200
    payload = response.json()
    result = payload["results"][0]

    for field in ("sentiment", "score", "confidence", "emotions", "aspects", "summary"):
        assert field in result

    assert result["analysis_method"] == "lexicon_only"
    assert result["neural_label"] is None
    assert result["neural_score"] is None
    assert "aggregate" in payload
