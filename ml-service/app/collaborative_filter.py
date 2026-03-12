import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.linalg import svds
from sklearn.metrics.pairwise import cosine_similarity
from collections import defaultdict
import logging
from .models import InteractionRecord, CFScore

logger = logging.getLogger(__name__)


class CollaborativeFilter:
    """
    Matrix Factorization Collaborative Filtering using SVD.

    Algorithm:
    1. Build user-opportunity interaction matrix
    2. Apply SVD decomposition to find latent factors
    3. Find users similar to target user in latent space
    4. Score opportunities based on similar users' preferences

    This is the same approach used by Netflix, Spotify, Amazon.
    """

    def __init__(self, n_factors: int = 20):
        self.n_factors = n_factors

    def _build_matrix(
        self,
        interactions: list[InteractionRecord],
        user_ids: list[str],
        opp_ids: list[str],
    ) -> np.ndarray:
        """Build user-opportunity interaction matrix."""
        user_idx = {uid: i for i, uid in enumerate(user_ids)}
        opp_idx = {oid: i for i, oid in enumerate(opp_ids)}

        matrix = np.zeros((len(user_ids), len(opp_ids)))

        for rec in interactions:
            if rec.userId in user_idx and rec.opportunityId in opp_idx:
                ui = user_idx[rec.userId]
                oi = opp_idx[rec.opportunityId]
                # Take max weight if multiple interactions
                matrix[ui][oi] = max(matrix[ui][oi], rec.weight)

        return matrix

    def recommend(
        self,
        target_user_id: str,
        interactions: list[InteractionRecord],
        candidate_opp_ids: list[str],
        top_n: int = 10,
    ) -> list[CFScore]:
        """
        Generate CF recommendations for target user.
        Returns scores for candidate opportunities.
        """
        if not interactions:
            logger.info("No interactions — CF cannot generate scores")
            return []

        # Get unique users and opportunities
        all_user_ids = list({r.userId for r in interactions})
        all_opp_ids = list(
            {r.opportunityId for r in interactions} | set(candidate_opp_ids)
        )

        if target_user_id not in all_user_ids:
            logger.info(
                "Target user %s has no interactions", target_user_id
            )
            return []

        if len(all_user_ids) < 3:
            logger.info("Too few users for CF (need at least 3)")
            return []

        # Build interaction matrix
        matrix = self._build_matrix(
            interactions, all_user_ids, all_opp_ids
        )

        target_idx = all_user_ids.index(target_user_id)
        opp_idx_map = {oid: i for i, oid in enumerate(all_opp_ids)}

        # Already interacted opportunities (exclude from recommendations)
        already_seen = {
            r.opportunityId
            for r in interactions
            if r.userId == target_user_id
        }

        try:
            # SVD decomposition
            # k = min(n_factors, matrix dimensions - 1)
            k = min(
                self.n_factors,
                min(matrix.shape) - 1,
                len(all_user_ids) - 1,
            )

            if k < 1:
                return []

            sparse_matrix = csr_matrix(matrix)
            U, sigma, Vt = svds(sparse_matrix, k=k)

            # Reconstruct full matrix (predicted scores)
            sigma_diag = np.diag(sigma)
            predicted = np.dot(np.dot(U, sigma_diag), Vt)

            # Get target user's predicted scores
            user_scores = predicted[target_idx]

            # Find similar users (cosine similarity in latent space)
            user_factors = np.dot(U, sigma_diag)
            target_factors = user_factors[target_idx].reshape(1, -1)
            similarities = cosine_similarity(
                target_factors, user_factors
            ).flatten()

            # Count similar users per opportunity
            # (users who interacted with it AND are similar to target)
            opp_similar_users: dict[str, int] = defaultdict(int)
            for i, uid in enumerate(all_user_ids):
                if uid == target_user_id:
                    continue
                if similarities[i] > 0.3:  # similarity threshold
                    for rec in interactions:
                        if rec.userId == uid:
                            opp_similar_users[rec.opportunityId] += 1

            # Score candidates
            results = []
            for opp_id in candidate_opp_ids:
                if opp_id in already_seen:
                    continue

                if opp_id not in opp_idx_map:
                    # New opportunity with no interactions
                    results.append(CFScore(
                        opportunityId=opp_id,
                        score=0.0,
                        similarUsers=0,
                        confidence="low",
                    ))
                    continue

                oi = opp_idx_map[opp_id]
                raw_score = float(user_scores[oi])

                # Normalize to 0–1
                all_scores = user_scores[user_scores > 0]
                if len(all_scores) > 0:
                    score = float(np.clip(
                        raw_score / (np.max(all_scores) + 1e-8),
                        0, 1
                    ))
                else:
                    score = 0.0

                sim_users = opp_similar_users.get(opp_id, 0)

                # Confidence based on similar users count
                if sim_users >= 5:
                    confidence = "high"
                elif sim_users >= 2:
                    confidence = "medium"
                else:
                    confidence = "low"

                results.append(CFScore(
                    opportunityId=opp_id,
                    score=round(score, 4),
                    similarUsers=sim_users,
                    confidence=confidence,
                ))

            # Sort by score descending
            results.sort(key=lambda x: x.score, reverse=True)
            return results[:top_n]

        except Exception as e:
            logger.warning("CF recommendation failed: %s", e)
            return []
