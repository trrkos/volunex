from app.models import OpportunityItem, RecommendationResult, VolunteerProfile
from app.reranker import Reranker


class FakeCrossEncoder:
    def __init__(self, scores):
        self.scores = scores
        self.pairs = None

    def predict(self, pairs, batch_size=16, show_progress_bar=False):
        self.pairs = pairs
        return self.scores[: len(pairs)]


def test_reranker_returns_top_k_with_scores(monkeypatch):
    reranker = Reranker()
    fake_model = FakeCrossEncoder([0.2, 0.8, 0.4])
    monkeypatch.setattr(reranker, "_load_model", lambda: fake_model)

    candidates = [
        {"id": "a", "text": "park cleanup", "score": 0.1},
        {"id": "b", "text": "animal shelter", "score": 0.2},
        {"id": "c", "text": "food drive", "score": 0.3},
    ]

    results = reranker.rerank("volunteer with animals", candidates, top_k=2)

    assert results is not None
    assert len(results) == 2
    assert results[0]["id"] == "b"
    assert all("rerank_score" in result for result in results)
    assert fake_model.pairs == [
        ["volunteer with animals", "park cleanup"],
        ["volunteer with animals", "animal shelter"],
    ]


def test_reranker_failure_allows_caller_fallback(monkeypatch):
    reranker = Reranker()
    monkeypatch.setattr(reranker, "_load_model", lambda: None)
    candidates = [{"id": "a", "text": "park cleanup", "score": 0.1}]

    reranked = reranker.rerank("cleanup", candidates, top_k=10)

    assert reranked is None
    assert (reranked or candidates) == candidates


def test_hybrid_recommend_reasons_include_cross_encoder(monkeypatch):
    import app.hybrid_recommender as hybrid_module

    volunteer = VolunteerProfile(
        userId="v1",
        city="Moscow",
        categories=["ecology"],
        skills=["cleanup"],
        bio="I like park cleanup",
    )
    opportunities = [
        OpportunityItem(
            id="o1",
            title="Park cleanup",
            description="Help clean the city park",
            city="Moscow",
            categories=["ecology"],
            skills=["cleanup"],
        ),
        OpportunityItem(
            id="o2",
            title="Food drive",
            description="Sort pantry donations",
            city="Moscow",
            categories=["social"],
            skills=["sorting"],
        ),
    ]

    def fake_bert_recommend(volunteer, opportunities, top_n=10):
        return [
            RecommendationResult(
                opportunityId=opportunity.id,
                score=0.7 - index * 0.1,
                reasons=["engine:e5_precomputed"],
            )
            for index, opportunity in enumerate(opportunities[:top_n])
        ]

    class FakeReranker:
        def rerank(self, query, candidates, top_k=10):
            return [
                {**candidate, "rerank_score": 0.9 - index * 0.1}
                for index, candidate in enumerate(candidates[:top_k])
            ]

    monkeypatch.setenv("ENABLE_RERANKER", "true")
    monkeypatch.setenv("RERANK_TOP_K", "50")
    monkeypatch.setattr(hybrid_module, "bert_recommend", fake_bert_recommend)
    monkeypatch.setattr(hybrid_module, "Reranker", lambda: FakeReranker())

    results = hybrid_module.hybrid_recommend(volunteer, opportunities, [], top_n=2)

    assert len(results) == 2
    assert all(result.rerank_applied for result in results)
    assert all(result.rerank_score is not None for result in results)
    assert "reranked_by_cross_encoder" in results[0].reasons
    assert any(reason.startswith("engine:") for reason in results[0].reasons)
