import type { StateCreator } from 'zustand';
import { UserRole } from '../types';
import type { Opportunity } from '../types';
import { OPPORTUNITIES } from '../constants';
import { asApiError, getApiClient } from '../api';
import type { AppState } from './types';

export type OpportunitiesSlice = Pick<
  AppState,
  | 'opportunities'
  | 'addOpportunity'
  | 'listOpportunities'
  | 'loadOrganizerOpportunities'
  | 'createOpportunity'
  | 'updateOpportunity'
>;

export const createOpportunitiesSlice: StateCreator<AppState, [], [], OpportunitiesSlice> = (set, get) => ({
  opportunities: OPPORTUNITIES,

  addOpportunity: (opp: Opportunity) => {
    set((state) => ({ opportunities: [opp, ...state.opportunities] }));
  },

  listOpportunities: async (req) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const page = await api.listOpportunities(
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
      return { ok: true as const, page };
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  loadOrganizerOpportunities: async () => {
    const snapshot = get();
    const me = snapshot.currentUser;
    if (!me || me.role !== UserRole.ORGANIZER) return;
    const api = getApiClient();
    try {
      const page = await api.listOpportunities(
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
        me,
        { organizerId: me.id, page: { limit: 100 } }
      );
      const incoming = page.items;
      set((state) => {
        const byId = new Map(state.opportunities.map((o) => [o.id, o]));
        incoming.forEach((o) => byId.set(o.id, o));
        return { opportunities: [...byId.values()] };
      });
    } catch {
      // ignore
    }
  },

  createOpportunity: async (opp) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const { opportunity } = await api.createOpportunity(
        {
          users: snapshot.users,
          opportunities: snapshot.opportunities,
          applications: snapshot.applications,
          conversations: snapshot.conversations,
          orgVerifications: snapshot.orgVerifications,
          moderationReports: snapshot.moderationReports,
          hourEntries: snapshot.hourEntries,
          certificates: snapshot.certificates,
          auditEvents: snapshot.auditEvents,
          platformSettings: snapshot.platformSettings,
        },
        snapshot.currentUser,
        opp
      );
      set((state) => ({ opportunities: [opportunity, ...state.opportunities] }));
      return { ok: true as const, opportunity };
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  updateOpportunity: async (id, patch) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const { opportunity } = await api.updateOpportunity(
        {
          users: snapshot.users,
          opportunities: snapshot.opportunities,
          applications: snapshot.applications,
          conversations: snapshot.conversations,
          orgVerifications: snapshot.orgVerifications,
          moderationReports: snapshot.moderationReports,
          hourEntries: snapshot.hourEntries,
          certificates: snapshot.certificates,
          auditEvents: snapshot.auditEvents,
          platformSettings: snapshot.platformSettings,
        },
        snapshot.currentUser,
        { id, patch }
      );
      set((state) => ({
        opportunities: state.opportunities.map((o) => (o.id === id ? { ...o, ...opportunity } : o)),
      }));
      return { ok: true as const, opportunity };
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },
});
