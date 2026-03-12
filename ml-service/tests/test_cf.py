"""Unit tests for collaborative_filter.CollaborativeFilter.recommend()."""
import pytest
from app.models import InteractionRecord
from app.collaborative_filter import CollaborativeFilter


def test_cf_recommend_empty_interactions():
    """No interactions returns empty list."""
    cf = CollaborativeFilter(n_factors=20)
    result = cf.recommend(
        target_user_id="u1",
        interactions=[],
        candidate_opp_ids=["o1", "o2"],
        top_n=10,
    )
    assert result == []


def test_cf_recommend_target_user_not_in_matrix():
    """Target user with no interactions returns empty list."""
    cf = CollaborativeFilter(n_factors=5)
    interactions = [
        InteractionRecord(userId="u2", opportunityId="o1", weight=1.0),
        InteractionRecord(userId="u3", opportunityId="o1", weight=1.0),
        InteractionRecord(userId="u4", opportunityId="o2", weight=1.0),
    ]
    result = cf.recommend(
        target_user_id="u1",
        interactions=interactions,
        candidate_opp_ids=["o1", "o2"],
        top_n=10,
    )
    assert result == []


def test_cf_recommend_too_few_users():
    """Fewer than 3 users returns empty list."""
    cf = CollaborativeFilter(n_factors=5)
    interactions = [
        InteractionRecord(userId="u1", opportunityId="o1", weight=1.0),
        InteractionRecord(userId="u2", opportunityId="o1", weight=1.0),
    ]
    result = cf.recommend(
        target_user_id="u1",
        interactions=interactions,
        candidate_opp_ids=["o1"],
        top_n=10,
    )
    assert result == []


def test_cf_recommend_minimal_matrix():
    """Minimal valid matrix (3+ users, target has interactions) returns scores."""
    cf = CollaborativeFilter(n_factors=3)
    interactions = [
        InteractionRecord(userId="u1", opportunityId="o1", weight=1.0),
        InteractionRecord(userId="u1", opportunityId="o2", weight=0.5),
        InteractionRecord(userId="u2", opportunityId="o1", weight=2.0),
        InteractionRecord(userId="u2", opportunityId="o3", weight=1.0),
        InteractionRecord(userId="u3", opportunityId="o2", weight=1.0),
        InteractionRecord(userId="u3", opportunityId="o3", weight=1.0),
    ]
    result = cf.recommend(
        target_user_id="u1",
        interactions=interactions,
        candidate_opp_ids=["o1", "o2", "o3"],
        top_n=10,
    )
    assert isinstance(result, list)
    for r in result:
        assert hasattr(r, "opportunityId")
        assert hasattr(r, "score")
        assert hasattr(r, "similarUsers")
        assert r.confidence in ("high", "medium", "low")
    opp_ids = [r.opportunityId for r in result]
    assert "o1" in opp_ids or "o2" in opp_ids or "o3" in opp_ids


def test_cf_recommend_single_candidate():
    """Single candidate_opp_id returns at most one score (or empty if already seen)."""
    cf = CollaborativeFilter(n_factors=3)
    interactions = [
        InteractionRecord(userId="u1", opportunityId="o1", weight=1.0),
        InteractionRecord(userId="u2", opportunityId="o1", weight=1.0),
        InteractionRecord(userId="u3", opportunityId="o2", weight=1.0),
    ]
    result = cf.recommend(
        target_user_id="u1",
        interactions=interactions,
        candidate_opp_ids=["o2"],
        top_n=10,
    )
    assert len(result) <= 1
    if result:
        assert result[0].opportunityId == "o2"
        assert 0 <= result[0].score <= 1


def test_cf_recommend_already_seen_excluded():
    """Opportunities already interacted by target user are excluded from recommendations."""
    cf = CollaborativeFilter(n_factors=3)
    interactions = [
        InteractionRecord(userId="u1", opportunityId="o1", weight=1.0),
        InteractionRecord(userId="u2", opportunityId="o1", weight=1.0),
        InteractionRecord(userId="u2", opportunityId="o2", weight=1.0),
        InteractionRecord(userId="u3", opportunityId="o1", weight=1.0),
        InteractionRecord(userId="u3", opportunityId="o2", weight=1.0),
    ]
    result = cf.recommend(
        target_user_id="u1",
        interactions=interactions,
        candidate_opp_ids=["o1", "o2"],
        top_n=10,
    )
    opp_ids = [r.opportunityId for r in result]
    assert "o1" not in opp_ids


def test_cf_n_factors_small():
    """Small n_factors still produces valid recommendations when matrix is small."""
    cf = CollaborativeFilter(n_factors=2)
    interactions = [
        InteractionRecord(userId="u1", opportunityId="o1", weight=1.0),
        InteractionRecord(userId="u2", opportunityId="o1", weight=1.0),
        InteractionRecord(userId="u3", opportunityId="o2", weight=1.0),
    ]
    result = cf.recommend(
        target_user_id="u1",
        interactions=interactions,
        candidate_opp_ids=["o2"],
        top_n=5,
    )
    assert isinstance(result, list)
