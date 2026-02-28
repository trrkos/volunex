import { UserRole } from '../types';

/**
 * Единый источник правды: куда вести пользователя по роли.
 * Используется в App.tsx (RoleRoute fallback), Layouts.tsx (навбар), MyProjectsRedirectPage.
 */

export const ROLE_HOME_PATH: Record<UserRole, string> = {
  [UserRole.GUEST]: '/',
  [UserRole.VOLUNTEER]: '/app',
  [UserRole.ORGANIZER]: '/org',
  [UserRole.MODERATOR]: '/moderation',
  [UserRole.ADMIN]: '/admin',
};

/** Путь "моя зона" в навбаре (заявки, инициативы, модерация, админка). */
export const ROLE_MY_AREA_PATH: Record<UserRole, string> = {
  [UserRole.GUEST]: '/my-projects',
  [UserRole.VOLUNTEER]: '/my-applications',
  [UserRole.ORGANIZER]: '/my-initiatives',
  [UserRole.MODERATOR]: '/moderation',
  [UserRole.ADMIN]: '/admin',
};

/** i18n-ключ подписи пункта "моя зона" в навбаре. */
export const ROLE_MY_AREA_LABEL_KEY: Record<UserRole, string> = {
  [UserRole.GUEST]: 'nav.myProjects',
  [UserRole.VOLUNTEER]: 'nav.myApplications',
  [UserRole.ORGANIZER]: 'nav.myInitiatives',
  [UserRole.MODERATOR]: 'nav.moderation',
  [UserRole.ADMIN]: 'nav.admin',
};

/** Куда редиректить при заходе не в свою зону (например, орг на /admin). */
export const ROLE_FALLBACK_PATH: Record<UserRole, string> = {
  [UserRole.GUEST]: '/',
  [UserRole.VOLUNTEER]: '/app',
  [UserRole.ORGANIZER]: '/org',
  [UserRole.MODERATOR]: '/moderation',
  [UserRole.ADMIN]: '/admin',
};

export function getHomePath(role: UserRole | null): string {
  if (!role) return '/';
  return ROLE_HOME_PATH[role] ?? '/app';
}

export function getMyAreaPath(role: UserRole | null): string {
  if (!role) return '/my-projects';
  return ROLE_MY_AREA_PATH[role] ?? '/my-projects';
}

export function getMyAreaLabelKey(role: UserRole | null): string {
  if (!role) return 'nav.myProjects';
  return ROLE_MY_AREA_LABEL_KEY[role] ?? 'nav.myProjects';
}

export function getFallbackPath(role: UserRole): string {
  return ROLE_FALLBACK_PATH[role] ?? '/app';
}
