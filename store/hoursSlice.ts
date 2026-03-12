import type { StateCreator } from 'zustand';
import { CERTIFICATES, HOUR_ENTRIES } from '../constants';
import { asApiError, getApiClient } from '../api';
import type { ApiSnapshot } from '../api/contracts';
import type { AppState } from './types';

export type HoursSlice = Pick<
  AppState,
  | 'hourEntries'
  | 'certificates'
  | 'addHourEntry'
  | 'setHourEntryStatus'
  | 'generateCertificate'
>;

export const createHoursSlice: StateCreator<AppState, [], [], HoursSlice> = (set, get) => ({
  hourEntries: HOUR_ENTRIES,
  certificates: CERTIFICATES,

  addHourEntry: async (entry) => {
    const api = getApiClient();
    const { currentUser, users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates } = get();
    try {
      const { entry: created } = await api.addHourEntry(
        { users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates },
        currentUser,
        entry
      );
      set((state) => ({ hourEntries: [created, ...state.hourEntries] }));
      return { ok: true } as const;
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  setHourEntryStatus: async (id, status, reviewerNote) => {
    const api = getApiClient();
    const snapshot = get() as unknown as ApiSnapshot;
    const currentUser = get().currentUser;
    try {
      await api.setHourEntryStatus(snapshot, currentUser, { id, status, reviewerNote });
      set((state) => ({
        hourEntries: state.hourEntries.map((h) =>
          h.id === id ? { ...h, status, reviewerNote, updatedAt: new Date().toISOString() } : h
        ),
      }));
      return { ok: true } as const;
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },

  generateCertificate: async (periodLabel) => {
    const api = getApiClient();
    const { currentUser, users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates } = get();
    try {
      const { certificate } = await api.generateCertificate(
        { users, opportunities, applications, conversations, orgVerifications, moderationReports, hourEntries, certificates },
        currentUser,
        { periodLabel }
      );
      if (certificate) set((state) => ({ certificates: [certificate, ...state.certificates] }));
      return certificate;
    } catch {
      return null;
    }
  },
});
