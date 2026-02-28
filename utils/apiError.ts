import type { TFunction } from 'i18next';
import { ApiError } from '../api';

export type ApiErrorOverrides = Partial<Record<ApiError['code'], string>>;

/**
 * Map ApiError -> i18n message.
 * - Uses `overrides` when provided (e.g. CONFLICT -> apply.errors.alreadyApplied)
 * - Falls back to generic `errors.*` keys
 */
export function getApiErrorMessage(t: TFunction, error: ApiError, overrides?: ApiErrorOverrides) {
  const overrideKey = overrides?.[error.code];
  if (overrideKey) return t(overrideKey);

  const genericKey =
    error.code === 'UNAUTHORIZED'
      ? 'errors.unauthorized'
      : error.code === 'FORBIDDEN'
      ? 'errors.forbidden'
      : error.code === 'NOT_FOUND'
      ? 'errors.notFound'
      : error.code === 'CONFLICT'
      ? 'errors.conflict'
      : error.code === 'VALIDATION'
      ? 'errors.validation'
      : error.code === 'NETWORK'
      ? 'errors.network'
      : 'errors.unknown';

  return t(genericKey);
}

