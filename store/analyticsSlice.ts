import type { StateCreator } from 'zustand';
import { asApiError, getApiClient } from '../api';
import type { AppState } from './types';

export type AnalyticsSlice = Pick<AppState, 'productEvents' | 'trackEvent'>;

export const createAnalyticsSlice: StateCreator<AppState, [], [], AnalyticsSlice> = (set, get) => ({
  productEvents: [],

  trackEvent: async (name, props) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const { event } = await api.trackEvent(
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
        { name, props }
      );
      set((state) => ({ productEvents: [event, ...state.productEvents] }));
      return { ok: true as const, event };
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },
});
