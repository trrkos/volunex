import type { StateCreator } from 'zustand';
import { NotificationType, UserRole } from '../types';
import type { ModerationReport, ModerationReportHistoryEntry, ModerationSettings } from '../types';
import { DEFAULT_MODERATION_SETTINGS, MODERATION_REPORTS } from '../constants';
import { asApiError, getApiClient } from '../api';
import { createNotification } from './_utils';
import type { AppState } from './types';

export type ModerationSlice = Pick<
  AppState,
  | 'moderationReports'
  | 'setModerationStatus'
  | 'assignModerationReport'
  | 'addModerationReport'
  | 'updateModerationSettings'
>;

export const createModerationSlice: StateCreator<AppState, [], [], ModerationSlice> = (set, get) => ({
  moderationReports: MODERATION_REPORTS,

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

  assignModerationReport: (reportId, assignedToUserId) => {
    const { currentUser, users, moderationReports } = get();
    if (!currentUser || ![UserRole.ADMIN, UserRole.MODERATOR].includes(currentUser.role)) return;
    const found = moderationReports.find((r) => r.id === reportId);
    if (!found) return;
    const assignee = assignedToUserId ? users.find((u) => u.id === assignedToUserId) : null;
    const historyEntry: ModerationReportHistoryEntry = {
      id: `mh_${Date.now()}_${Math.random().toString(16).slice(2)}`,
      reportId,
      actorId: currentUser.id,
      actorName: currentUser.name,
      action: 'ASSIGNED',
      note: assignee ? assignee.name : undefined,
      createdAt: new Date().toISOString(),
    };
    const history = [...(found.history ?? []), historyEntry];
    set((state) => ({
      moderationReports: state.moderationReports.map((r) =>
        r.id === reportId
          ? { ...r, assignedToUserId: assignedToUserId ?? undefined, history, updatedAt: new Date().toISOString() }
          : r
      ),
    }));
  },

  addModerationReport: (report) => {
    set((state) => {
      const now = new Date().toISOString();
      const next: ModerationReport = {
        ...report,
        id: `rep_${Date.now()}`,
        createdAt: now,
        updatedAt: now,
      };
      return { moderationReports: [next, ...state.moderationReports] };
    });
    const state = get();
    const moderators = state.users.filter(
      (u) => u.role === UserRole.ADMIN || u.role === UserRole.MODERATOR
    );
    const targetLabel = report.targetLabel ?? report.targetType;
    const title =
      state.locale === 'ru' ? `Новая жалоба: ${targetLabel}` : `New report: ${targetLabel}`;
    const body = report.reason ?? report.details ?? '';
    moderators.forEach((m) => {
      if (m.id !== report.reporterId) {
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
