import type { StateCreator } from 'zustand';
import { ReviewTargetType } from '../types';
import type { Review } from '../types';
import { REVIEWS } from '../constants';
import { asApiError, getApiClient } from '../api';
import type { AppState } from './types';

export type ReviewsSlice = Pick<
  AppState,
  | 'reviews'
  | 'createReview'
  | 'loadOpportunitySentiment'
  | 'addReview'
>;

export const createReviewsSlice: StateCreator<AppState, [], [], ReviewsSlice> = (set, get) => ({
  reviews: REVIEWS,

  createReview: async (req) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const result = await api.createReview(
        {
          users: snapshot.users,
          opportunities: snapshot.opportunities,
          applications: snapshot.applications,
          conversations: snapshot.conversations,
          orgMembers: snapshot.orgMembers,
          orgInvites: snapshot.orgInvites,
          orgConversationMetas: snapshot.orgConversationMetas,
          productEvents: snapshot.productEvents,
          orgVerifications: snapshot.orgVerifications,
          moderationReports: snapshot.moderationReports,
          hourEntries: snapshot.hourEntries,
          certificates: snapshot.certificates,
          auditEvents: snapshot.auditEvents,
          platformSettings: snapshot.platformSettings,
        },
        snapshot.currentUser,
        req
      );
      if (snapshot.currentUser) {
        const review: Review = {
          id: result.id,
          authorId: snapshot.currentUser.id,
          targetId: req.opportunityId,
          targetType: ReviewTargetType.ORGANIZATION,
          opportunityId: req.opportunityId,
          rating: req.rating,
          text: req.text ?? undefined,
          createdAt: new Date().toISOString(),
        };
        set({ reviews: [review, ...get().reviews] });
      }
      return { ok: true as const, result };
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  loadOpportunitySentiment: async (opportunityId) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const sentiment = await api.getOpportunitySentiment(
        {
          users: snapshot.users,
          opportunities: snapshot.opportunities,
          applications: snapshot.applications,
          conversations: snapshot.conversations,
          orgMembers: snapshot.orgMembers,
          orgInvites: snapshot.orgInvites,
          orgConversationMetas: snapshot.orgConversationMetas,
          productEvents: snapshot.productEvents,
          orgVerifications: snapshot.orgVerifications,
          moderationReports: snapshot.moderationReports,
          hourEntries: snapshot.hourEntries,
          certificates: snapshot.certificates,
          auditEvents: snapshot.auditEvents,
          platformSettings: snapshot.platformSettings,
        },
        snapshot.currentUser,
        opportunityId
      );
      return { ok: true as const, sentiment };
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  addReview: (review: Review) => {
    set((state) => ({ reviews: [review, ...state.reviews] }));
    void get().trackEvent('REVIEW_CREATE', {
      reviewId: review.id,
      targetId: review.targetId,
      targetType: review.targetType,
      rating: review.rating,
      opportunityId: review.opportunityId,
    });
  },
});
