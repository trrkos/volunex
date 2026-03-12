"""Unit tests for sentiment_analyzer: batch_analyze() and compute_opportunity_sentiment()."""
import pytest
from app.sentiment_analyzer import (
    batch_analyze,
    compute_opportunity_sentiment,
    SentimentResult,
    SentimentAnalyzer,
)


# ─── batch_analyze() ───────────────────────────────────────────────────────


def test_batch_analyze_empty_input():
    """Empty reviews list returns empty list."""
    assert batch_analyze([]) == []


def test_batch_analyze_single_review_with_text():
    """Single review with text returns one SentimentResult."""
    reviews = [{"text": "Всё было отлично, рекомендую!", "rating": 5}]
    results = batch_analyze(reviews)
    assert len(results) == 1
    assert isinstance(results[0], SentimentResult)
    assert results[0].sentiment in ("positive", "neutral", "negative")
    assert 0 <= results[0].score <= 1
    assert "отлично" in results[0].summary or "Позитивный" in results[0].summary


def test_batch_analyze_single_review_rating_only():
    """Review with only rating (no text) uses rating for score."""
    reviews = [{"text": None, "rating": 1}]
    results = batch_analyze(reviews)
    assert len(results) == 1
    assert results[0].sentiment == "negative"
    assert results[0].score == 0.0


def test_batch_analyze_missing_fields():
    """Reviews with missing text/rating get defaults (neutral)."""
    reviews = [{"text": None, "rating": None}, {}]
    results = batch_analyze(reviews)
    assert len(results) == 2
    for r in results:
        assert r.sentiment == "neutral"
        assert r.score == 0.5
        assert r.confidence == 0.0
        assert "Недостаточно данных" in r.summary


def test_batch_analyze_negative_text():
    """Negative words produce negative sentiment."""
    reviews = [{"text": "Ужасно организовано, разочарован", "rating": 2}]
    results = batch_analyze(reviews)
    assert len(results) == 1
    assert results[0].sentiment in ("negative", "neutral")
    assert results[0].score <= 0.5


# ─── compute_opportunity_sentiment() ─────────────────────────────────────────


def test_compute_opportunity_sentiment_empty_results():
    """Empty results return no_reviews label and zeros."""
    out = compute_opportunity_sentiment([])
    assert out["overallScore"] is None
    assert out["label"] == "no_reviews"
    assert out["reviewCount"] == 0
    assert out["positiveRatio"] == 0.0


def test_compute_opportunity_sentiment_single_positive():
    """Single positive result yields positive label."""
    results = [
        SentimentResult("positive", 0.8, 0.85, [], {}, "Ok"),
    ]
    out = compute_opportunity_sentiment(results)
    assert out["label"] == "positive"
    assert out["reviewCount"] == 1
    assert out["positiveRatio"] == 1.0
    assert out["negativeRatio"] == 0.0
    assert out["overallScore"] == 0.8


def test_compute_opportunity_sentiment_single_negative():
    """Single negative result yields negative label."""
    results = [
        SentimentResult("negative", 0.2, 0.8, [], {}, "Bad"),
    ]
    out = compute_opportunity_sentiment(results)
    assert out["label"] == "negative"
    assert out["positiveRatio"] == 0.0
    assert out["negativeRatio"] == 1.0


def test_compute_opportunity_sentiment_mixed_reviews():
    """Mixed positive/negative reviews yield correct ratios."""
    results = [
        SentimentResult("positive", 0.7, 0.8, [], {}, ""),
        SentimentResult("negative", 0.3, 0.8, [], {}, ""),
        SentimentResult("neutral", 0.5, 0.7, [], {}, ""),
    ]
    out = compute_opportunity_sentiment(results)
    assert out["reviewCount"] == 3
    assert out["positiveRatio"] == pytest.approx(0.33, abs=0.01)
    assert out["negativeRatio"] == pytest.approx(0.33, abs=0.01)
    assert out["overallScore"] == pytest.approx(0.5, abs=0.01)


def test_compute_opportunity_sentiment_top_emotions():
    """topEmotions aggregates emotions from results."""
    results = [
        SentimentResult("positive", 0.8, 0.8, ["радость", "благодарность"], {}, ""),
        SentimentResult("positive", 0.75, 0.8, ["радость"], {}, ""),
    ]
    out = compute_opportunity_sentiment(results)
    assert "радость" in out["topEmotions"]
    assert out["reviewCount"] == 2
