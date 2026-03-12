import type { StateCreator } from 'zustand';
import { asApiError, getApiClient } from '../api';
import type { AppState } from './types';

export type RecommendationsSlice = Pick<AppState, 'listRecommendations'>;

export const createRecommendationsSlice: StateCreator<AppState, [], [], RecommendationsSlice> = (_set, get) => ({
  listRecommendations: async (req) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const result = await api.listRecommendations(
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
      return { ok: true as const, result };
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },
});
