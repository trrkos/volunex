import type { StateCreator } from 'zustand';
import type { Notification } from '../types';
import { NOTIFICATIONS } from '../constants';
import { asApiError, getApiClient } from '../api';
import type { AppState } from './types';

export type NotificationsSlice = Pick<
  AppState,
  | 'notifications'
  | 'notificationsLoading'
  | 'notificationsError'
  | 'newBadgeCount'
  | 'fetchNotifications'
  | 'markNotificationRead'
  | 'markAllNotificationsRead'
  | 'addNotification'
  | 'setNewBadgeCount'
  | 'incrementNewBadgeCount'
  | 'loadNewBadgeCount'
>;

export const createNotificationsSlice: StateCreator<AppState, [], [], NotificationsSlice> = (set, get) => ({
  notifications: getApiClient().mode === 'mock' ? NOTIFICATIONS : [],
  notificationsLoading: false,
  notificationsError: null,
  newBadgeCount: 0,

  fetchNotifications: async () => {
    const api = getApiClient();
    set({ notificationsLoading: true, notificationsError: null });
    try {
      const page = await api.listNotifications();
      set({ notifications: page.items, notificationsLoading: false, notificationsError: null });
      return { ok: true } as const;
    } catch (e) {
      const error = asApiError(e);
      set({ notificationsLoading: false, notificationsError: error.message });
      return { ok: false as const, error };
    }
  },

  markNotificationRead: async (id) => {
    const api = getApiClient();
    const previous = get().notifications;
    set((state) => ({
      notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
    try {
      const updated = await api.markNotificationRead(id);
      set((state) => ({
        notifications: state.notifications.map((n) => (n.id === id ? updated : n)),
        notificationsError: null,
      }));
      return { ok: true } as const;
    } catch (e) {
      const error = asApiError(e);
      set({ notifications: previous, notificationsError: error.message });
      return { ok: false as const, error };
    }
  },

  markAllNotificationsRead: async () => {
    const api = getApiClient();
    const previous = get().notifications;
    const currentUserId = get().currentUser?.id;
    if (!currentUserId) {
      return { ok: true } as const;
    }
    set((state) => {
      return {
        notifications: state.notifications.map((n) =>
          n.userId === currentUserId ? { ...n, read: true } : n
        ),
      };
    });
    try {
      await api.markAllNotificationsRead();
      set({ notificationsError: null });
      return { ok: true } as const;
    } catch (e) {
      const error = asApiError(e);
      set({ notifications: previous, notificationsError: error.message });
      return { ok: false as const, error };
    }
  },

  addNotification: (notification: Notification) => {
    set((state) => {
      if (state.notifications.some((n) => n.id === notification.id)) {
        return state;
      }
      return { notifications: [notification, ...state.notifications] };
    });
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
