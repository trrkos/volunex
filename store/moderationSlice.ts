import type { StateCreator } from 'zustand';
import { NotificationType, UserRole } from '../types';
import type { ModerationReport, ModerationSettings } from '../types';
import { DEFAULT_MODERATION_SETTINGS, MODERATION_REPORTS } from '../constants';
import { asApiError, getApiClient } from '../api';
import { createNotification } from './_utils';
import type { AppState } from './types';

export type ModerationSlice = Pick<
  AppState,
  | 'moderationReports'
  | 'listModerationReports'
  | 'setModerationStatus'
  | 'assignModerationReport'
  | 'addModerationReport'
  | 'updateModerationSettings'
>;

export const createModerationSlice: StateCreator<AppState, [], [], ModerationSlice> = (set, get) => ({
  moderationReports: MODERATION_REPORTS,

  listModerationReports: async (req = {}) => {
    const api = getApiClient();
    const { currentUser, users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates } = get();
    try {
      const page = await api.listModerationReports(
        { users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates },
        currentUser,
        { page: { limit: 100, cursor: null }, ...req }
      );
      set({ moderationReports: page.items });
      return { ok: true as const, page };
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  setModerationStatus: async (id, status, note) => {
    const api = getApiClient();
    const { currentUser, users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates } = get();
    try {
      const { report } = await api.setModerationStatus(
        { users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates },
        currentUser,
        { id, status, note }
      );
      set((state) => ({
        moderationReports: state.moderationReports.map((r) => (r.id === id ? report : r)),
      }));
      return { ok: true } as const;
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  assignModerationReport: async (reportId, assignedToUserId) => {
    const api = getApiClient();
    const { currentUser, users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates } = get();
    if (!currentUser || ![UserRole.ADMIN, UserRole.MODERATOR].includes(currentUser.role)) {
      return { ok: false as const, error: asApiError(new Error('Forbidden')) };
    }
    try {
      const { report } = await api.assignModerationReport(
        { users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates },
        currentUser,
        { id: reportId, assignedToUserId }
      );
      set((state) => ({
        moderationReports: state.moderationReports.map((r) => (r.id === reportId ? report : r)),
      }));
      return { ok: true as const };
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  addModerationReport: async (report) => {
    const api = getApiClient();
    const state = get();
    if (!state.currentUser) {
      return { ok: false as const, error: asApiError(new Error('Unauthorized')) };
    }
    let created: ModerationReport;
    try {
      const res = await api.createModerationReport(
        {
          users: state.users,
          opportunities: state.opportunities,
          applications: state.applications,
          conversations: state.conversations,
          orgVerifications: state.orgVerifications,
          moderationReports: state.moderationReports,
          hourEntries: state.hourEntries,
          certificates: state.certificates,
        },
        state.currentUser,
        report
      );
      created = res.report;
      set((s) => ({ moderationReports: [created, ...s.moderationReports] }));
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
    const moderators = state.users.filter(
      (u) => u.role === UserRole.ADMIN || u.role === UserRole.MODERATOR
    );
    const targetLabel = report.targetLabel ?? report.targetType;
    const title =
      state.locale === 'ru' ? `Новая жалоба: ${targetLabel}` : `New report: ${targetLabel}`;
    const body = report.reason ?? report.details ?? '';
    moderators.forEach((m) => {
      if (m.id !== created.reporterId) {
        get().addNotification(
          createNotification({
            userId: m.id,
            type: NotificationType.NEW_MODERATION_REPORT,
            title,
            body,
            link: '/#/moderation',
          })
        );
      }
    });
    return { ok: true as const, report: created };
  },

  updateModerationSettings: (settings: Partial<ModerationSettings>) => {
    set((state) => {
      const current = state.platformSettings?.moderationSettings ?? DEFAULT_MODERATION_SETTINGS;
      const next: ModerationSettings = { ...DEFAULT_MODERATION_SETTINGS, ...current, ...settings };
      return {
        platformSettings: {
          ...state.platformSettings,
          moderationSettings: next,
        },
      };
    });
  },
});
