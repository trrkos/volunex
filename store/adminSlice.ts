import type { StateCreator } from 'zustand';
import { AUDIT_EVENTS, PLATFORM_SETTINGS } from '../constants';
import { asApiError, getApiClient } from '../api';
import type { AppState } from './types';

export type AdminSlice = Pick<
  AppState,
  | 'auditEvents'
  | 'platformSettings'
  | 'setUserRole'
  | 'setUserStatus'
  | 'setOpportunityVisibility'
  | 'updatePlatformSettings'
>;

export const createAdminSlice: StateCreator<AppState, [], [], AdminSlice> = (set, get) => ({
  auditEvents: AUDIT_EVENTS,
  platformSettings: PLATFORM_SETTINGS,

  setUserRole: async (userId, role) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const { user, auditEvent } = await api.setUserRole(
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
        },
        snapshot.currentUser,
        { userId, role }
      );
      set((state) => ({
        users: state.users.map((u) => (u.id === user.id ? { ...u, ...user } : u)),
        auditEvents: [auditEvent, ...state.auditEvents],
      }));
      return { ok: true } as const;
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  setUserStatus: async (userId, status) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const { user, auditEvent } = await api.setUserStatus(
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
        },
        snapshot.currentUser,
        { userId, status }
      );
      set((state) => ({
        users: state.users.map((u) => (u.id === user.id ? { ...u, ...user } : u)),
        auditEvents: [auditEvent, ...state.auditEvents],
      }));
      return { ok: true } as const;
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  setOpportunityVisibility: async (opportunityId, hidden, reason) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const { opportunity, auditEvent } = await api.setOpportunityVisibility(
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
        },
        snapshot.currentUser,
        { opportunityId, hidden, reason }
      );
      set((state) => ({
        opportunities: state.opportunities.map((o) =>
          o.id === opportunity.id ? { ...o, ...opportunity } : o
        ),
        auditEvents: [auditEvent, ...state.auditEvents],
      }));
      return { ok: true } as const;
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  updatePlatformSettings: async (settings) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const { settings: next, auditEvent } = await api.updatePlatformSettings(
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
        { settings }
      );
      set((state) => ({
        platformSettings: next,
        auditEvents: [auditEvent, ...state.auditEvents],
      }));
      return { ok: true } as const;
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },
});
