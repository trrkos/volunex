from __future__ import annotations

import logging
import os
from collections import defaultdict
from dataclasses import dataclass
from typing import Any, Iterable

import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.linalg import svds
from sklearn.metrics.pairwise import cosine_similarity

from .models import CFScore, InteractionRecord, OpportunityItem, VolunteerProfile

logger = logging.getLogger(__name__)

CF_ENGINE_AUTO = "auto"
CF_ENGINE_LIGHTFM = "lightfm"
CF_ENGINE_LEGACY = "legacy"
CF_ENGINE_DISABLED = "disabled"
CF_ENGINE_SKIPPED = "skipped"
CF_ENGINE_VALUES = {
    CF_ENGINE_AUTO,
    CF_ENGINE_LIGHTFM,
    CF_ENGINE_LEGACY,
    CF_ENGINE_DISABLED,
}


@dataclass
class CFRunResult:
    scores: list[CFScore]
    engine: str
    status: str
    details: str = ""

    @property
    def applied(self) -> bool:
        return self.engine in {CF_ENGINE_LIGHTFM, CF_ENGINE_LEGACY} and bool(self.scores)


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, str(default)))
    except (TypeError, ValueError):
        return default


def _configured_engine() -> str:
    engine = (os.getenv("CF_ENGINE", CF_ENGINE_AUTO) or CF_ENGINE_AUTO).strip().lower()
    if engine not in CF_ENGINE_VALUES:
        logger.warning("Unknown CF_ENGINE=%s; falling back to auto", engine)
        return CF_ENGINE_AUTO
    return engine


def _normalize_token(value: Any) -> str:
    return str(value or "").strip().lower()


def _iter_values(value: Any) -> Iterable[str]:
    if value is None:
        return []
    if isinstance(value, str):
        return [value]
    try:
        return [str(item) for item in value if item is not None]
    except TypeError:
        return [str(value)]


def _list_attr(obj: Any, names: Iterable[str]) -> list[str]:
    values: list[str] = []
    for name in names:
        if isinstance(obj, dict):
            raw = obj.get(name)
        else:
            raw = getattr(obj, name, None)
        values.extend(_iter_values(raw))
    return values


def _add_feature(features: set[str], prefix: str, value: Any) -> None:
    token = _normalize_token(value)
    if token:
        features.add(f"{prefix}:{token}")


def _opportunity_content_features(opp: Any) -> list[str]:
    features: set[str] = set()
    for category in _list_attr(opp, ("categories", "category")):
        _add_feature(features, "category", category)
    for skill in _list_attr(opp, ("skills", "tags")):
        _add_feature(features, "skill", skill)
    city = opp.get("city") if isinstance(opp, dict) else getattr(opp, "city", None)
    if not city:
        city = opp.get("location") if isinstance(opp, dict) else getattr(opp, "location", None)
    _add_feature(features, "city", city)
    for format_value in _list_attr(opp, ("type", "format", "mode")):
        _add_feature(features, "format", format_value)
    return sorted(features)


def _volunteer_content_features(volunteer: VolunteerProfile | None) -> list[str]:
    if volunteer is None:
        return []
    features: set[str] = set()
    for category in volunteer.categories:
        _add_feature(features, "category", category)
    for skill in volunteer.skills:
        _add_feature(features, "skill", skill)
    _add_feature(features, "city", volunteer.city)
    return sorted(features)


def _inferred_user_features_from_opportunity(opp: Any | None) -> list[str]:
    if opp is None:
        return []
    features = set(_opportunity_content_features(opp))
    return sorted(features)


def _confidence_from_support(similar_users: int) -> str:
    if similar_users >= 5:
        return "high"
    if similar_users >= 2:
        return "medium"
    return "low"


def _support_counts(
    interactions: list[InteractionRecord],
    target_user_id: str,
) -> dict[str, int]:
    users_by_opp: dict[str, set[str]] = defaultdict(set)
    for rec in interactions:
        if rec.userId != target_user_id:
            users_by_opp[rec.opportunityId].add(rec.userId)
    return {opp_id: len(user_ids) for opp_id, user_ids in users_by_opp.items()}


def _minmax_normalize(scores: np.ndarray) -> np.ndarray:
    if scores.size == 0:
        return scores
    finite = np.where(np.isfinite(scores), scores, 0.0)
    min_score = float(np.min(finite))
    max_score = float(np.max(finite))
    if np.isclose(max_score, min_score):
        return np.full_like(finite, 0.5, dtype=np.float64)
    return np.clip((finite - min_score) / (max_score - min_score), 0.0, 1.0)


class LegacyCollaborativeFilter:
    """
    Matrix Factorization Collaborative Filtering using SVD.

    The public `CollaborativeFilter` alias below keeps the legacy endpoint and
    older tests compatible while HybridCollaborativeFilter can select LightFM.
    """

    def __init__(self, n_factors: int = 20):
        self.n_factors = n_factors

    def _build_matrix(
        self,
        interactions: list[InteractionRecord],
        user_ids: list[str],
        opp_ids: list[str],
    ) -> np.ndarray:
        user_idx = {uid: i for i, uid in enumerate(user_ids)}
        opp_idx = {oid: i for i, oid in enumerate(opp_ids)}

        matrix = np.zeros((len(user_ids), len(opp_ids)))

        for rec in interactions:
            if rec.userId in user_idx and rec.opportunityId in opp_idx:
                ui = user_idx[rec.userId]
                oi = opp_idx[rec.opportunityId]
                matrix[ui][oi] = max(matrix[ui][oi], rec.weight)

        return matrix

    def recommend(
        self,
        target_user_id: str,
        interactions: list[InteractionRecord],
        candidate_opp_ids: list[str],
        top_n: int = 10,
        volunteer: VolunteerProfile | None = None,
        opportunities: list[OpportunityItem] | None = None,
    ) -> list[CFScore]:
        if not interactions:
            logger.info("No interactions - legacy CF cannot generate scores")
            return []

        all_user_ids = list({r.userId for r in interactions})
        all_opp_ids = list({r.opportunityId for r in interactions} | set(candidate_opp_ids))

        if target_user_id not in all_user_ids:
            logger.info("Target user %s has no interactions", target_user_id)
            return []

        if len(all_user_ids) < 3:
            logger.info("Too few users for legacy CF (need at least 3)")
            return []

        matrix = self._build_matrix(interactions, all_user_ids, all_opp_ids)

        target_idx = all_user_ids.index(target_user_id)
        opp_idx_map = {oid: i for i, oid in enumerate(all_opp_ids)}
        already_seen = {
            r.opportunityId for r in interactions if r.userId == target_user_id
        }

        try:
            k = min(
                self.n_factors,
                min(matrix.shape) - 1,
                len(all_user_ids) - 1,
            )

            if k < 1:
                return []

            sparse_matrix = csr_matrix(matrix)
            U, sigma, Vt = svds(sparse_matrix, k=k)

            sigma_diag = np.diag(sigma)
            predicted = np.dot(np.dot(U, sigma_diag), Vt)
            user_scores = predicted[target_idx]

            user_factors = np.dot(U, sigma_diag)
            target_factors = user_factors[target_idx].reshape(1, -1)
            similarities = cosine_similarity(target_factors, user_factors).flatten()

            opp_similar_users: dict[str, int] = defaultdict(int)
            for i, uid in enumerate(all_user_ids):
                if uid == target_user_id:
                    continue
                if similarities[i] > 0.3:
                    for rec in interactions:
                        if rec.userId == uid:
                            opp_similar_users[rec.opportunityId] += 1

            results = []
            for opp_id in candidate_opp_ids:
                if opp_id in already_seen:
                    continue

                if opp_id not in opp_idx_map:
                    results.append(
                        CFScore(
                            opportunityId=opp_id,
                            score=0.0,
                            similarUsers=0,
                            confidence="low",
                            engine=CF_ENGINE_LEGACY,
                        )
                    )
                    continue

                oi = opp_idx_map[opp_id]
                raw_score = float(user_scores[oi])

                all_scores = user_scores[user_scores > 0]
                if len(all_scores) > 0:
                    score = float(np.clip(raw_score / (np.max(all_scores) + 1e-8), 0, 1))
                else:
                    score = 0.0

                sim_users = opp_similar_users.get(opp_id, 0)

                results.append(
                    CFScore(
                        opportunityId=opp_id,
                        score=round(score, 4),
                        similarUsers=sim_users,
                        confidence=_confidence_from_support(sim_users),
                        engine=CF_ENGINE_LEGACY,
                    )
                )

            results.sort(key=lambda x: x.score, reverse=True)
            return results[:top_n]

        except Exception as exc:
            logger.warning("Legacy CF recommendation failed: %s", exc)
            return []


class CollaborativeFilter(LegacyCollaborativeFilter):
    """Backward-compatible public legacy SVD collaborative filter."""


class LightFMCollaborativeFilter:
    """LightFM collaborative filter with profile and opportunity content features."""

    def __init__(
        self,
        epochs: int = 10,
        num_components: int = 32,
        random_state: int = 42,
    ):
        self.epochs = max(1, epochs)
        self.num_components = max(1, num_components)
        self.random_state = random_state

    def _load_lightfm_classes(self):
        from lightfm import LightFM
        from lightfm.data import Dataset

        return LightFM, Dataset

    def recommend(
        self,
        target_user_id: str,
        interactions: list[InteractionRecord],
        candidate_opp_ids: list[str],
        top_n: int = 10,
        volunteer: VolunteerProfile | None = None,
        opportunities: list[OpportunityItem] | None = None,
    ) -> list[CFScore] | None:
        if not candidate_opp_ids:
            return []
        if not interactions:
            logger.info("No interactions - LightFM cannot train")
            return None

        try:
            LightFM, Dataset = self._load_lightfm_classes()
        except Exception as exc:
            logger.warning("LightFM unavailable; falling back to legacy CF: %s", exc)
            return None

        try:
            opp_by_id = {opp.id: opp for opp in opportunities or []}
            all_user_ids = sorted({rec.userId for rec in interactions} | {target_user_id})
            all_opp_ids = sorted(
                {rec.opportunityId for rec in interactions}
                | set(candidate_opp_ids)
                | set(opp_by_id.keys())
            )
            if len(all_opp_ids) < 2:
                logger.info("Too few opportunities for LightFM")
                return None

            user_feature_rows: list[tuple[str, list[str]]] = []
            user_feature_names: set[str] = set()
            inferred_features: dict[str, set[str]] = defaultdict(set)
            for rec in interactions:
                inferred_features[rec.userId].update(
                    _inferred_user_features_from_opportunity(opp_by_id.get(rec.opportunityId))
                )

            for user_id in all_user_ids:
                features = set(inferred_features.get(user_id, set()))
                if user_id == target_user_id:
                    features.update(_volunteer_content_features(volunteer))
                sorted_features = sorted(features)
                user_feature_names.update(sorted_features)
                user_feature_rows.append((user_id, sorted_features))

            item_feature_rows: list[tuple[str, list[str]]] = []
            item_feature_names: set[str] = set()
            for opp_id in all_opp_ids:
                features = _opportunity_content_features(opp_by_id.get(opp_id)) if opp_id in opp_by_id else []
                item_feature_names.update(features)
                item_feature_rows.append((opp_id, features))

            dataset = Dataset()
            dataset.fit(
                users=all_user_ids,
                items=all_opp_ids,
                user_features=sorted(user_feature_names),
                item_features=sorted(item_feature_names),
            )

            interaction_rows = [
                (rec.userId, rec.opportunityId, float(max(0.0, rec.weight)))
                for rec in interactions
                if rec.userId in all_user_ids and rec.opportunityId in all_opp_ids and rec.weight > 0
            ]
            if not interaction_rows:
                logger.info("No positive interactions for LightFM")
                return None

            interactions_matrix, weights_matrix = dataset.build_interactions(interaction_rows)
            user_features_matrix = dataset.build_user_features(user_feature_rows, normalize=False)
            item_features_matrix = dataset.build_item_features(item_feature_rows, normalize=False)

            model = LightFM(
                loss="warp",
                random_state=self.random_state,
                no_components=self.num_components,
            )
            model.fit(
                interactions_matrix,
                sample_weight=weights_matrix,
                user_features=user_features_matrix,
                item_features=item_features_matrix,
                epochs=self.epochs,
                num_threads=1,
            )

            user_id_map, _, item_id_map, _ = dataset.mapping()
            if target_user_id not in user_id_map:
                logger.info("Target user %s missing from LightFM mapping", target_user_id)
                return None

            already_seen = {
                rec.opportunityId for rec in interactions if rec.userId == target_user_id
            }
            scored_candidate_ids = [
                opp_id
                for opp_id in candidate_opp_ids
                if opp_id in item_id_map and opp_id not in already_seen
            ]
            if not scored_candidate_ids:
                return []

            target_idx = user_id_map[target_user_id]
            item_indices = np.asarray(
                [item_id_map[opp_id] for opp_id in scored_candidate_ids],
                dtype=np.int32,
            )
            user_indices = np.full(item_indices.shape, target_idx, dtype=np.int32)
            raw_scores = np.asarray(
                model.predict(
                    user_indices,
                    item_indices,
                    user_features=user_features_matrix,
                    item_features=item_features_matrix,
                    num_threads=1,
                ),
                dtype=np.float64,
            ).reshape(-1)
            normalized_scores = _minmax_normalize(raw_scores)
            support = _support_counts(interactions, target_user_id)

            results = [
                CFScore(
                    opportunityId=opp_id,
                    score=round(float(score), 4),
                    similarUsers=support.get(opp_id, 0),
                    confidence=_confidence_from_support(support.get(opp_id, 0)),
                    engine=CF_ENGINE_LIGHTFM,
                )
                for opp_id, score in zip(scored_candidate_ids, normalized_scores)
            ]
            results.sort(key=lambda item: item.score, reverse=True)
            return results[:top_n]
        except Exception as exc:
            logger.warning("LightFM recommendation failed; falling back to legacy CF: %s", exc)
            return None


class HybridCollaborativeFilter:
    """Selector for LightFM, legacy SVD, or disabled collaborative filtering."""

    def __init__(self, legacy: LegacyCollaborativeFilter | None = None):
        self.legacy = legacy or LegacyCollaborativeFilter(n_factors=20)

    def _new_lightfm(self) -> LightFMCollaborativeFilter:
        return LightFMCollaborativeFilter(
            epochs=_env_int("LIGHTFM_EPOCHS", 10),
            num_components=_env_int("LIGHTFM_NUM_COMPONENTS", 32),
            random_state=42,
        )

    def _legacy_result(
        self,
        target_user_id: str,
        interactions: list[InteractionRecord],
        candidate_opp_ids: list[str],
        top_n: int,
        volunteer: VolunteerProfile | None,
        opportunities: list[OpportunityItem] | None,
        details: str = "",
    ) -> CFRunResult:
        scores = self.legacy.recommend(
            target_user_id=target_user_id,
            interactions=interactions,
            candidate_opp_ids=candidate_opp_ids,
            top_n=top_n,
            volunteer=volunteer,
            opportunities=opportunities,
        )
        status = "ok" if scores else CF_ENGINE_SKIPPED
        return CFRunResult(
            scores=scores,
            engine=CF_ENGINE_LEGACY if scores else CF_ENGINE_SKIPPED,
            status=status,
            details=details or ("legacy_ok" if scores else "legacy_unavailable"),
        )

    def _lightfm_result(
        self,
        target_user_id: str,
        interactions: list[InteractionRecord],
        candidate_opp_ids: list[str],
        top_n: int,
        volunteer: VolunteerProfile | None,
        opportunities: list[OpportunityItem] | None,
    ) -> CFRunResult | None:
        scores = self._new_lightfm().recommend(
            target_user_id=target_user_id,
            interactions=interactions,
            candidate_opp_ids=candidate_opp_ids,
            top_n=top_n,
            volunteer=volunteer,
            opportunities=opportunities,
        )
        if scores is None:
            return None
        return CFRunResult(
            scores=scores,
            engine=CF_ENGINE_LIGHTFM if scores else CF_ENGINE_SKIPPED,
            status="ok" if scores else CF_ENGINE_SKIPPED,
            details="lightfm_ok" if scores else "lightfm_no_scores",
        )

    def recommend(
        self,
        target_user_id: str,
        interactions: list[InteractionRecord],
        candidate_opp_ids: list[str],
        top_n: int = 10,
        volunteer: VolunteerProfile | None = None,
        opportunities: list[OpportunityItem] | None = None,
    ) -> CFRunResult:
        engine = _configured_engine()
        if engine == CF_ENGINE_DISABLED:
            return CFRunResult(
                scores=[],
                engine=CF_ENGINE_DISABLED,
                status=CF_ENGINE_SKIPPED,
                details="cf_disabled",
            )
        if not interactions:
            return CFRunResult(
                scores=[],
                engine=CF_ENGINE_SKIPPED,
                status=CF_ENGINE_SKIPPED,
                details="no_interactions",
            )

        if engine == CF_ENGINE_LEGACY:
            return self._legacy_result(
                target_user_id,
                interactions,
                candidate_opp_ids,
                top_n,
                volunteer,
                opportunities,
                details="forced_legacy",
            )

        if engine == CF_ENGINE_LIGHTFM:
            lightfm_result = self._lightfm_result(
                target_user_id,
                interactions,
                candidate_opp_ids,
                top_n,
                volunteer,
                opportunities,
            )
            if lightfm_result is not None:
                return lightfm_result
            return self._legacy_result(
                target_user_id,
                interactions,
                candidate_opp_ids,
                top_n,
                volunteer,
                opportunities,
                details="lightfm_failed_legacy_fallback",
            )

        min_interactions = max(0, _env_int("LIGHTFM_MIN_INTERACTIONS", 20))
        if len(interactions) >= min_interactions:
            lightfm_result = self._lightfm_result(
                target_user_id,
                interactions,
                candidate_opp_ids,
                top_n,
                volunteer,
                opportunities,
            )
            if lightfm_result is not None:
                return lightfm_result
            return self._legacy_result(
                target_user_id,
                interactions,
                candidate_opp_ids,
                top_n,
                volunteer,
                opportunities,
                details="auto_lightfm_failed_legacy_fallback",
            )

        return self._legacy_result(
            target_user_id,
            interactions,
            candidate_opp_ids,
            top_n,
            volunteer,
            opportunities,
            details="auto_below_lightfm_min_interactions",
        )
