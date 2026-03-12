"""Unit tests for recommender.recommend() — uses TF-IDF (BERT mocked unavailable)."""
import pytest
from app.models import VolunteerProfile, OpportunityItem
from app.recommender import recommend


def test_recommend_empty_opportunities():
    """Empty opportunities list returns empty list."""
    vol = VolunteerProfile(userId="u1", city="Москва", categories=[], skills=[], bio=None)
    assert recommend(vol, []) == []
    assert recommend(vol, [], top_n=5) == []


def test_recommend_single_item():
    """Single opportunity returns one recommendation with score and reasons."""
    vol = VolunteerProfile(
        userId="u1",
        city="Москва",
        categories=["экология"],
        skills=["уборка"],
        bio="Люблю природу",
    )
    opps = [
        OpportunityItem(
            id="opp1",
            title="Уборка парка",
            description="Помощь в уборке парка",
            city="Москва",
            categories=["экология"],
            skills=["уборка"],
        ),
    ]
    results = recommend(vol, opps, top_n=10)
    assert len(results) == 1
    assert results[0].opportunityId == "opp1"
    assert 0 <= results[0].score <= 1
    assert isinstance(results[0].reasons, list)
    assert len(results[0].reasons) >= 1


def test_recommend_city_boost():
    """Matching city adds boost; score for same-city opp is higher than for other city."""
    vol = VolunteerProfile(
        userId="u1",
        city="Казань",
        categories=["образование"],
        skills=[],
        bio="",
    )
    opps = [
        OpportunityItem(
            id="same_city",
            title="Уроки в Казани",
            description="Помощь школьникам",
            city="Казань",
            categories=["образование"],
            skills=[],
        ),
        OpportunityItem(
            id="other_city",
            title="Уроки в Москве",
            description="Помощь школьникам в Москве",
            city="Москва",
            categories=["образование"],
            skills=[],
        ),
    ]
    results = recommend(vol, opps, top_n=10)
    assert len(results) == 2
    ids = [r.opportunityId for r in results]
    assert "same_city" in ids and "other_city" in ids
    score_same = next(r.score for r in results if r.opportunityId == "same_city")
    score_other = next(r.score for r in results if r.opportunityId == "other_city")
    assert score_same >= score_other
    reasons_same = next(r.reasons for r in results if r.opportunityId == "same_city")
    assert any("Казань" in rev for rev in reasons_same)


def test_recommend_empty_volunteer_profile():
    """Empty volunteer profile returns fallback message and equal scores."""
    vol = VolunteerProfile(userId="u1", city=None, categories=[], skills=[], bio=None)
    opps = [
        OpportunityItem(id="o1", title="A", description="Desc A", city=None, categories=[], skills=[]),
        OpportunityItem(id="o2", title="B", description="Desc B", city=None, categories=[], skills=[]),
    ]
    results = recommend(vol, opps, top_n=10)
    assert len(results) == 2
    for r in results:
        assert r.score == 0.5
        assert "Заполните профиль" in r.reasons[0]


def test_recommend_missing_optional_fields():
    """Opportunities with None city/categories/skills do not crash."""
    vol = VolunteerProfile(userId="u1", city=None, categories=["x"], skills=[], bio=None)
    opps = [
        OpportunityItem(
            id="minimal",
            title="Title only",
            description="",
            city=None,
            categories=[],
            skills=[],
        ),
    ]
    results = recommend(vol, opps, top_n=5)
    assert len(results) == 1
    assert results[0].opportunityId == "minimal"
    assert isinstance(results[0].reasons, list)


def test_recommend_top_n_limits_results():
    """top_n limits the number of returned recommendations."""
    vol = VolunteerProfile(userId="u1", city="Москва", categories=["здоровье"], skills=[], bio="")
    opps = [
        OpportunityItem(
            id=f"opp_{i}",
            title=f"Opp {i}",
            description=f"Description {i}",
            city="Москва",
            categories=["здоровье"],
            skills=[],
        )
        for i in range(5)
    ]
    results = recommend(vol, opps, top_n=2)
    assert len(results) == 2
