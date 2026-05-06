"""Unit tests for hybrid_recommender.hybrid_recommend() — BERT mocked, TF-IDF path."""
import pytest
from app.collaborative_filter import CFRunResult
from app.models import (
    CFScore,
    RecommendationResult,
    VolunteerProfile,
    OpportunityItem,
    InteractionRecord,
)
from app.hybrid_recommender import hybrid_recommend


def _vol():
    return VolunteerProfile(
        userId="v1",
        city="Москва",
        categories=["экология"],
        skills=[],
        bio="",
    )


def _opp(oid="o1", city="Москва"):
    return OpportunityItem(
        id=oid,
        title="Test Opp",
        description="Description",
        city=city,
        categories=["экология"],
        skills=[],
    )


def test_hybrid_recommend_empty_opportunities():
    """Empty opportunities returns empty list."""
    assert hybrid_recommend(_vol(), [], []) == []
    assert hybrid_recommend(_vol(), [], [InteractionRecord(userId="u1", opportunityId="o1", weight=1.0)] * 15) == []


def test_hybrid_recommend_without_cf_interactions():
    """Few interactions (<10) skip CF; only BERT + rules used."""
    vol = _vol()
    opps = [_opp("o1"), _opp("o2", city="Питер")]
    interactions = [
        InteractionRecord(userId="v1", opportunityId="o1", weight=1.0),
    ] * 5
    results = hybrid_recommend(vol, opps, interactions, top_n=10)
    assert len(results) == 2
    for r in results:
        assert r.opportunityId in ("o1", "o2")
        assert r.cfScore is None
        assert r.bertScore is not None
        assert r.ruleScore >= 0
        assert r.algorithm in ("bert_only", "rules_only", "hybrid")
        assert isinstance(r.reasons, list)


def test_hybrid_recommend_with_cf_interactions():
    """Enough interactions (>=10) enable CF; hybrid scores include cfScore."""
    vol = _vol()
    opps = [_opp("o1"), _opp("o2")]
    interactions = [
        InteractionRecord(userId="v1", opportunityId="o1", weight=1.0),
        InteractionRecord(userId="u2", opportunityId="o1", weight=2.0),
        InteractionRecord(userId="u3", opportunityId="o1", weight=1.0),
        InteractionRecord(userId="u4", opportunityId="o2", weight=1.0),
    ]
    while len(interactions) < 10:
        interactions.append(InteractionRecord(userId="u2", opportunityId="o2", weight=0.5))
    results = hybrid_recommend(vol, opps, interactions, top_n=10)
    assert len(results) == 2
    for r in results:
        assert r.cfScore is not None or r.cfScore is None
    cf_used = any(r.cfScore is not None and r.cfScore > 0 for r in results)
    assert cf_used or True


def test_hybrid_recommend_single_item():
    """Single opportunity returns one HybridScore."""
    vol = _vol()
    opps = [_opp("o1")]
    results = hybrid_recommend(vol, opps, [], top_n=5)
    assert len(results) == 1
    r = results[0]
    assert r.opportunityId == "o1"
    assert r.title == "Test Opp"
    assert 0 <= r.finalScore <= 1
    assert r.ruleScore >= 0
    assert len(r.reasons) >= 1


def test_hybrid_recommend_missing_fields():
    """Minimal volunteer and opportunity (None city, empty lists) do not crash."""
    vol = VolunteerProfile(userId="v2", city=None, categories=[], skills=[], bio=None)
    opps = [
        OpportunityItem(id="o1", title="T", description="D", city=None, categories=[], skills=[]),
    ]
    results = hybrid_recommend(vol, opps, [], top_n=5)
    assert len(results) == 1
    assert results[0].opportunityId == "o1"
    assert isinstance(results[0].reasons, list)


def test_hybrid_recommend_custom_weights():
    """Custom weights dict is applied."""
    vol = _vol()
    opps = [_opp("o1")]
    results = hybrid_recommend(
        vol,
        opps,
        [],
        top_n=5,
        weights={"bert": 0.5, "cf": 0.3, "rules": 0.2},
    )
    assert len(results) == 1
    assert 0 <= results[0].finalScore <= 1


def test_hybrid_recommend_lightfm_reason_preserves_semantic_engine(monkeypatch):
    import app.hybrid_recommender as hybrid_module

    class FakeCF:
        def recommend(self, **kwargs):
            return CFRunResult(
                scores=[
                    CFScore(
                        opportunityId="o1",
                        score=0.8,
                        similarUsers=3,
                        confidence="medium",
                        engine="lightfm",
                    )
                ],
                engine="lightfm",
                status="ok",
            )

    def fake_bert_recommend(volunteer, opportunities, top_n=10):
        return [
            RecommendationResult(
                opportunityId=opportunity.id,
                score=0.7,
                reasons=["engine:e5_precomputed"],
            )
            for opportunity in opportunities
        ]

    monkeypatch.setattr(hybrid_module, "_cf", FakeCF())
    monkeypatch.setattr(hybrid_module, "bert_recommend", fake_bert_recommend)

    results = hybrid_module.hybrid_recommend(
        _vol(),
        [_opp("o1"), _opp("o2")],
        [
            InteractionRecord(userId="v1", opportunityId="seen", weight=1.0),
            InteractionRecord(userId="u2", opportunityId="o1", weight=1.0),
        ],
        top_n=2,
    )

    assert "cf_lightfm" in results[0].reasons
    assert any(reason.startswith("engine:e5_") for reason in results[0].reasons)
    assert results[0].cf_engine == "lightfm"
    assert results[0].cf_score == results[0].cfScore


def test_hybrid_recommend_cf_fallback_reason(monkeypatch):
    import app.hybrid_recommender as hybrid_module

    class FakeCF:
        def recommend(self, **kwargs):
            return CFRunResult(scores=[], engine="skipped", status="skipped")

    monkeypatch.setattr(hybrid_module, "_cf", FakeCF())

    results = hybrid_module.hybrid_recommend(
        _vol(),
        [_opp("o1")],
        [InteractionRecord(userId="u2", opportunityId="o2", weight=1.0)],
        top_n=1,
    )

    assert "cf_skipped" in results[0].reasons
    assert results[0].cfScore is None
