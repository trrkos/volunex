import type { StateCreator } from 'zustand';
import type { Notification } from '../types';
import { NOTIFICATIONS } from '../constants';
import { getApiClient } from '../api';
import type { AppState } from './types';

export type NotificationsSlice = Pick<
  AppState,
  | 'notifications'
  | 'newBadgeCount'
  | 'markNotificationRead'
  | 'markAllNotificationsRead'
  | 'addNotification'
  | 'setNewBadgeCount'
  | 'incrementNewBadgeCount'
  | 'loadNewBadgeCount'
>;

export const createNotificationsSlice: StateCreator<AppState, [], [], NotificationsSlice> = (set) => ({
  notifications: NOTIFICATIONS,
  newBadgeCount: 0,

  markNotificationRead: (id) => {
    set((state) => ({
      notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  },

  markAllNotificationsRead: () => {
    set((state) => {
      const currentUserId = state.currentUser?.id;
      if (!currentUserId) return state;
      return {
        notifications: state.notifications.map((n) =>
          n.userId === currentUserId ? { ...n, read: true } : n
        ),
      };
    });
  },

  addNotification: (notification: Notification) => {
    set((state) => ({ notifications: [notification, ...state.notifications] }));
  },

  setNewBadgeCount: (n) => set({ newBadgeCount: n }),

  incrementNewBadgeCount: () => set((s) => ({ newBadgeCount: s.newBadgeCount + 1 })),

  loadNewBadgeCount: async () => {
    const api = getApiClient();
    try {
      const r = await api.getNewBadgeCount();
      set({ newBadgeCount: r.count });
    } catch {
      set({ newBadgeCount: 0 });
    }
  },
});
