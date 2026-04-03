import type { StateCreator } from 'zustand';
import type { AppState } from './types';

export type OfflineSlice = Pick<
  AppState,
  'isOnline' | 'cachedOpportunitiesCount' | 'setOnlineStatus' | 'setCachedCount'
>;

export const createOfflineSlice: StateCreator<AppState, [], [], OfflineSlice> = (set) => ({
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  cachedOpportunitiesCount: 0,

  setOnlineStatus: (online) => set({ isOnline: online }),
  setCachedCount: (n) => set({ cachedOpportunitiesCount: n }),
});
