"""Unit tests for the neural sentiment wrapper without downloading models."""

from app.sentiment_neural import NeuralSentimentAnalyzer


class FakePipeline:
    def __init__(self, raw_label: str, score: float) -> None:
        self.raw_label = raw_label
        self.score = score

    def __call__(self, text: str, truncation: bool = True):
        return [[{"label": self.raw_label, "score": self.score}]]


def test_neural_analyzer_maps_raw_labels_to_common_format(monkeypatch):
    cases = [
        ("negative", "negative"),
        ("neutral", "neutral"),
        ("positive", "positive"),
        ("LABEL_0", "negative"),
        ("LABEL_1", "neutral"),
        ("LABEL_2", "positive"),
    ]

    for raw_label, expected in cases:
        analyzer = NeuralSentimentAnalyzer(model_name="fake-model")
        monkeypatch.setattr(analyzer, "_load_pipeline", lambda raw_label=raw_label: FakePipeline(raw_label, 0.91))

        result = analyzer.analyze("test review")

        assert result is not None
        assert result["label"] == expected
        assert result["score"] == 0.91
        assert result["raw_label"] == raw_label
        assert result["model"] == "fake-model"


def test_neural_analyzer_returns_none_on_inference_error(monkeypatch):
    class BrokenPipeline:
        def __call__(self, text: str, truncation: bool = True):
            raise RuntimeError("boom")

    analyzer = NeuralSentimentAnalyzer(model_name="fake-model")
    monkeypatch.setattr(analyzer, "_load_pipeline", lambda: BrokenPipeline())

    assert analyzer.analyze("test review") is None
