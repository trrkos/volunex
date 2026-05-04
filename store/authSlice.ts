import type { StateCreator } from 'zustand';
import { UserRole } from '../types';
import { MOCK_USER_ADMIN, MOCK_USER_MODERATOR, MOCK_USER_ORGANIZER, MOCK_USER_VOLUNTEER, USERS } from '../constants';
import i18n, { normalizeLocale } from '../i18n';
import { asApiError, clearAuthToken, getApiClient, logoutFromServer } from '../api';
import { getApiErrorMessage } from '../utils/apiError';
import type { AppState } from './types';

const syncI18nLocale = (input?: string | null) => {
  const locale = normalizeLocale(input ?? 'ru');
  if (i18n.language !== locale) void i18n.changeLanguage(locale);
  try {
    localStorage.setItem('volunex_locale', locale);
  } catch {
    // ignore
  }
  return locale;
};

export type AuthSlice = Pick<
  AppState,
  | 'currentUser'
  | 'isLoading'
  | 'authError'
  | 'locale'
  | 'users'
  | 'login'
  | 'register'
  | 'logout'
  | 'clearError'
  | 'setLocale'
  | 'requestPasswordReset'
  | 'resetPassword'
  | 'updateUserSkills'
  | 'updateCurrentUser'
  | 'saveCurrentUser'
>;

export const createAuthSlice: StateCreator<AppState, [], [], AuthSlice> = (set, get) => ({
  currentUser: null,
  isLoading: false,
  authError: null,
  locale: normalizeLocale(i18n.language),
  users: USERS,

  login: async (email, password) => {
    set({ isLoading: true, authError: null });
    const api = getApiClient();
    if (api.mode === 'http') {
      try {
        const res = await api.login({ email: email.trim().toLowerCase(), password });
        const locale = syncI18nLocale(res.user.locale);
        const nextUser = { ...res.user, locale };
        set((state) => ({
          currentUser: nextUser,
          users: state.users.some((u) => u.id === nextUser.id)
            ? state.users.map((u) => (u.id === nextUser.id ? { ...u, ...nextUser } : u))
            : [nextUser, ...state.users],
          locale,
          isLoading: false,
          authError: null,
        }));
        if (nextUser.role === UserRole.ORGANIZER) void get().loadOrgMembers();
        if (nextUser.role === UserRole.VOLUNTEER) api.getNewBadgeCount().then((r) => set({ newBadgeCount: r.count })).catch(() => {});
      } catch (e) {
        const err = asApiError(e);
        set({
          authError: getApiErrorMessage(i18n.t, err, {
            UNAUTHORIZED: 'auth.invalidCredentials',
            UNKNOWN: 'errors.serverOrNetwork',
          }),
          isLoading: false,
        });
      }
      return;
    }
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        if (!email.includes('@')) {
          set({ isLoading: false, authError: 'Некорректный email адрес' });
          resolve();
          return;
        }
        if (password.length < 6) {
          set({ isLoading: false, authError: 'Пароль должен быть не менее 6 символов' });
          resolve();
          return;
        }
        const emailNormalized = email.trim().toLowerCase();
        const existing = get().users.find((u) => u.email.trim().toLowerCase() === emailNormalized);
        const user =
          existing ??
          (emailNormalized === 'admin@volunex.local'
            ? { ...MOCK_USER_ADMIN, email: emailNormalized }
            : emailNormalized === 'moderator@volunex.local'
              ? { ...MOCK_USER_MODERATOR, email: emailNormalized }
              : emailNormalized === 'organizer@volunex.local'
                ? { ...MOCK_USER_ORGANIZER, email: emailNormalized }
                : emailNormalized === 'volunteer@volunex.local'
                  ? { ...MOCK_USER_VOLUNTEER, email: emailNormalized }
                  : emailNormalized === 'admin@volunex.dev'
                    ? MOCK_USER_ADMIN
                    : emailNormalized === 'moderator@volunex.dev'
                      ? MOCK_USER_MODERATOR
                      : emailNormalized.includes('org')
                        ? { ...MOCK_USER_ORGANIZER, email: emailNormalized }
                        : { ...MOCK_USER_VOLUNTEER, email: emailNormalized });
        const locale = syncI18nLocale(user.locale);
        const nextUser = { ...user, locale };
        set((state) => ({
          currentUser: nextUser,
          users: state.users.some((u) => u.id === nextUser.id)
            ? state.users.map((u) => (u.id === nextUser.id ? { ...u, ...nextUser } : u))
            : [nextUser, ...state.users],
          locale,
          isLoading: false,
        }));
        if (nextUser.role === UserRole.VOLUNTEER) {
          getApiClient().getNewBadgeCount().then((r) => set({ newBadgeCount: r.count })).catch(() => {});
        }
        resolve();
      }, 300);
    });
  },

  register: async (name, email, password, role) => {
    set({ isLoading: true, authError: null });
    const api = getApiClient();
    if (api.mode === 'http') {
      try {
        const res = await api.register({ name, email: email.trim().toLowerCase(), password, role });
        const locale = syncI18nLocale(res.user.locale);
        const nextUser = { ...res.user, locale };
        set((state) => ({
          currentUser: nextUser,
          users: state.users.some((u) => u.id === nextUser.id)
            ? state.users.map((u) => (u.id === nextUser.id ? { ...u, ...nextUser } : u))
            : [nextUser, ...state.users],
          locale: nextUser.locale ?? 'ru',
          isLoading: false,
          authError: null,
        }));
        if (nextUser.role === UserRole.ORGANIZER) void get().loadOrgMembers();
      } catch (e) {
        const err = asApiError(e);
        set({
          authError: getApiErrorMessage(i18n.t, err, { UNKNOWN: 'errors.serverOrNetwork' }),
          isLoading: false,
        });
      }
      return;
    }
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        if (!email.includes('@')) {
          set({ isLoading: false, authError: 'Некорректный email адрес' });
          resolve();
          return;
        }
        if (password.length < 6) {
          set({ isLoading: false, authError: i18n.t('auth.passwordMin') });
          resolve();
          return;
        }
        const newUser = {
          id: `new_${Date.now()}`,
          name,
          email,
          role,
          avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random`,
          skills: [],
          locale: normalizeLocale(i18n.language),
          impactHours: 0,
        };
        set((state) => ({
          currentUser: newUser,
          users: [newUser, ...state.users],
          locale: newUser.locale ?? 'ru',
          isLoading: false,
        }));
        resolve();
      }, 1200);
    });
  },

  logout: async () => {
    const api = getApiClient();
    if (api.mode === 'http') await logoutFromServer();
    else clearAuthToken();
    set({ currentUser: null });
  },

  clearError: () => set({ authError: null }),

  setLocale: (locale) => {
    const next = normalizeLocale(locale);
    i18n.changeLanguage(next);
    try {
      localStorage.setItem('volunex_locale', next);
    } catch {
      // ignore
    }
    set((state) => ({
      locale: next,
      currentUser: state.currentUser ? { ...state.currentUser, locale: next } : state.currentUser,
    }));
  },

  requestPasswordReset: async (email) => {
    const api = getApiClient();
    set({ isLoading: true, authError: null });
    try {
      await api.requestPasswordReset({ email });
      set({ isLoading: false });
      return { ok: true as const };
    } catch (e) {
      const error = asApiError(e);
      set({ isLoading: false, authError: getApiErrorMessage(i18n.t, error) });
      return { ok: false as const, error };
    }
  },

  resetPassword: async (token, newPassword) => {
    const api = getApiClient();
    set({ isLoading: true, authError: null });
    try {
      await api.resetPassword({ token, newPassword });
      set({ isLoading: false });
      return { ok: true as const };
    } catch (e) {
      const error = asApiError(e);
      set({ isLoading: false, authError: getApiErrorMessage(i18n.t, error) });
      return { ok: false as const, error };
    }
  },

  updateUserSkills: (skills) => {
    set((state) => ({
      currentUser: state.currentUser ? { ...state.currentUser, skills } : null,
    }));
  },

  updateCurrentUser: (patch) => {
    set((state) => {
      if (!state.currentUser) return state;
      const nextUser = {
        ...state.currentUser,
        ...patch,
        settings: patch.settings
          ? { ...(state.currentUser.settings ?? {}), ...patch.settings }
          : state.currentUser.settings,
      };
      return {
        ...state,
        currentUser: nextUser,
        users: state.users.some((u) => u.id === nextUser.id)
          ? state.users.map((u) => (u.id === nextUser.id ? { ...u, ...nextUser } : u))
          : [nextUser, ...state.users],
      };
    });
  },

  saveCurrentUser: async (patch) => {
    const api = getApiClient();
    const snapshot = get();
    try {
      const { user } = await api.updateMe(
        {
          users: snapshot.users,
          opportunities: snapshot.opportunities,
          applications: snapshot.applications,
          conversations: snapshot.conversations,
          orgVerifications: snapshot.orgVerifications,
          moderationReports: snapshot.moderationReports,
          hourEntries: snapshot.hourEntries,
          certificates: snapshot.certificates,
        },
        snapshot.currentUser,
        patch
      );
      set((state) => ({
        currentUser: user,
        users: state.users.some((u) => u.id === user.id)
          ? state.users.map((u) => (u.id === user.id ? { ...u, ...user } : u))
          : [user, ...state.users],
      }));
      return { ok: true } as const;
    } catch (e) {
      return { ok: false as const, error: asApiError(e) };
    }
  },
});
