from __future__ import annotations

import numpy as np

from app.collaborative_filter import (
    CF_ENGINE_DISABLED,
    CF_ENGINE_LEGACY,
    CF_ENGINE_LIGHTFM,
    HybridCollaborativeFilter,
    LightFMCollaborativeFilter,
)
from app.models import CFScore, InteractionRecord, OpportunityItem, VolunteerProfile


class FakeDataset:
    def fit(self, users, items, user_features=None, item_features=None):
        self.user_id_map = {user_id: index for index, user_id in enumerate(users)}
        self.item_id_map = {item_id: index for index, item_id in enumerate(items)}
        self.user_feature_map = {
            feature: index for index, feature in enumerate(user_features or [])
        }
        self.item_feature_map = {
            feature: index for index, feature in enumerate(item_features or [])
        }

    def build_interactions(self, rows):
        self.interactions = list(rows)
        return np.ones((1, 1)), np.ones((1, 1))

    def build_user_features(self, rows, normalize=False):
        self.user_features = list(rows)
        return self.user_features

    def build_item_features(self, rows, normalize=False):
        self.item_features = list(rows)
        return self.item_features

    def mapping(self):
        return (
            self.user_id_map,
            self.user_feature_map,
            self.item_id_map,
            self.item_feature_map,
        )


class FakeLightFM:
    def __init__(self, **kwargs):
        self.kwargs = kwargs

    def fit(self, *args, **kwargs):
        self.fit_kwargs = kwargs
        return self

    def predict(self, user_ids, item_ids, **kwargs):
        return np.asarray(item_ids, dtype=float) + 1.0


class ConstantLightFM(FakeLightFM):
    def predict(self, user_ids, item_ids, **kwargs):
        return np.ones(len(item_ids), dtype=float)


class FakeLegacy:
    def __init__(self):
        self.calls = 0

    def recommend(self, **kwargs):
        self.calls += 1
        return [
            CFScore(
                opportunityId="o2",
                score=0.7,
                similarUsers=2,
                confidence="medium",
                engine=CF_ENGINE_LEGACY,
            )
        ]


def _opps():
    return [
        OpportunityItem(
            id="o1",
            title="Park cleanup",
            description="Clean the park",
            city="Moscow",
            categories=["ecology"],
            skills=["cleanup"],
        ),
        OpportunityItem(
            id="o2",
            title="Animal shelter",
            description="Help shelter team",
            city="Moscow",
            categories=["animals"],
            skills=["care"],
        ),
        OpportunityItem(
            id="o3",
            title="Teaching",
            description="Tutor children",
            city="Kazan",
            categories=["education"],
            skills=["teaching"],
        ),
    ]


def _interactions():
    return [
        InteractionRecord(userId="u1", opportunityId="o1", weight=1.0),
        InteractionRecord(userId="u2", opportunityId="o1", weight=1.0),
        InteractionRecord(userId="u2", opportunityId="o2", weight=2.0),
        InteractionRecord(userId="u3", opportunityId="o2", weight=1.0),
        InteractionRecord(userId="u3", opportunityId="o3", weight=1.0),
    ]


def _volunteer(user_id="u1"):
    return VolunteerProfile(
        userId=user_id,
        city="Moscow",
        categories=["ecology"],
        skills=["cleanup"],
        bio="",
    )


def test_lightfm_returns_normalized_scores_for_candidates(monkeypatch):
    cf = LightFMCollaborativeFilter(epochs=1, num_components=4)
    monkeypatch.setattr(cf, "_load_lightfm_classes", lambda: (FakeLightFM, FakeDataset))

    result = cf.recommend(
        target_user_id="u1",
        interactions=_interactions(),
        candidate_opp_ids=["o2", "o3"],
        volunteer=_volunteer(),
        opportunities=_opps(),
        top_n=10,
    )

    assert result is not None
    assert [item.opportunityId for item in result]
    assert all(0.0 <= item.score <= 1.0 for item in result)
    assert {item.engine for item in result} == {CF_ENGINE_LIGHTFM}


def test_lightfm_equal_scores_normalize_to_half(monkeypatch):
    cf = LightFMCollaborativeFilter(epochs=1, num_components=4)
    monkeypatch.setattr(cf, "_load_lightfm_classes", lambda: (ConstantLightFM, FakeDataset))

    result = cf.recommend(
        target_user_id="u1",
        interactions=_interactions(),
        candidate_opp_ids=["o2", "o3"],
        volunteer=_volunteer(),
        opportunities=_opps(),
        top_n=10,
    )

    assert result is not None
    assert {item.score for item in result} == {0.5}


def test_lightfm_cold_start_user_with_profile_gets_recommendations(monkeypatch):
    cf = LightFMCollaborativeFilter(epochs=1, num_components=4)
    monkeypatch.setattr(cf, "_load_lightfm_classes", lambda: (FakeLightFM, FakeDataset))

    result = cf.recommend(
        target_user_id="cold",
        interactions=_interactions(),
        candidate_opp_ids=["o1", "o2", "o3"],
        volunteer=_volunteer("cold"),
        opportunities=_opps(),
        top_n=10,
    )

    assert result is not None
    assert len(result) == 3
    assert all(item.engine == CF_ENGINE_LIGHTFM for item in result)


def test_wrapper_falls_back_to_legacy_when_lightfm_fails(monkeypatch):
    monkeypatch.setenv("CF_ENGINE", "lightfm")
    monkeypatch.setattr(
        LightFMCollaborativeFilter,
        "recommend",
        lambda *args, **kwargs: None,
    )
    legacy = FakeLegacy()
    wrapper = HybridCollaborativeFilter(legacy=legacy)

    result = wrapper.recommend(
        target_user_id="u1",
        interactions=_interactions(),
        candidate_opp_ids=["o2"],
        volunteer=_volunteer(),
        opportunities=_opps(),
    )

    assert result.engine == CF_ENGINE_LEGACY
    assert result.scores[0].opportunityId == "o2"
    assert legacy.calls == 1


def test_cf_engine_legacy_uses_legacy(monkeypatch):
    monkeypatch.setenv("CF_ENGINE", "legacy")
    legacy = FakeLegacy()
    wrapper = HybridCollaborativeFilter(legacy=legacy)

    result = wrapper.recommend(
        target_user_id="u1",
        interactions=_interactions(),
        candidate_opp_ids=["o2"],
    )

    assert result.engine == CF_ENGINE_LEGACY
    assert legacy.calls == 1


def test_cf_engine_disabled_turns_cf_off(monkeypatch):
    monkeypatch.setenv("CF_ENGINE", "disabled")
    legacy = FakeLegacy()
    wrapper = HybridCollaborativeFilter(legacy=legacy)

    result = wrapper.recommend(
        target_user_id="u1",
        interactions=_interactions(),
        candidate_opp_ids=["o2"],
    )

    assert result.engine == CF_ENGINE_DISABLED
    assert result.scores == []
    assert legacy.calls == 0


def test_auto_with_few_interactions_uses_legacy(monkeypatch):
    monkeypatch.setenv("CF_ENGINE", "auto")
    monkeypatch.setenv("LIGHTFM_MIN_INTERACTIONS", "20")
    legacy = FakeLegacy()
    wrapper = HybridCollaborativeFilter(legacy=legacy)

    result = wrapper.recommend(
        target_user_id="u1",
        interactions=_interactions()[:2],
        candidate_opp_ids=["o2"],
    )

    assert result.engine == CF_ENGINE_LEGACY
    assert legacy.calls == 1
