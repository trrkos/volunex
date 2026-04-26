export const ACCESS_TOKEN_COOKIE = 'volunex_access_token';
export const REFRESH_TOKEN_COOKIE = 'volunex_refresh_token';

export function readCookie(header: string | string[] | undefined, name: string): string | null {
  const raw = Array.isArray(header) ? header.join(';') : header;
  if (!raw) return null;
  for (const part of raw.split(';')) {
    const trimmed = part.trim();
    const index = trimmed.indexOf('=');
    const key = index >= 0 ? trimmed.slice(0, index) : trimmed;
    if (key !== name) continue;
    const value = index >= 0 ? trimmed.slice(index + 1) : '';
    return decodeURIComponent(value);
  }
  return null;
}
