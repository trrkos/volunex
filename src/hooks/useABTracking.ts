import { useCallback, useMemo } from 'react';
import { getAuthToken } from '../../api/client';

function getSessionId(): string {
  const KEY = 'ab_session_id';
  let id = sessionStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(KEY, id);
  }
  return id;
}

function fireAndForget(
  eventType: string,
  opportunityId: string,
  sessionId: string,
  metadata?: Record<string, unknown>,
): void {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const token = getAuthToken();
  if (!token) return;

  fetch(`${baseUrl}/ab-test/track`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ eventType, opportunityId, sessionId, metadata }),
  }).catch(() => {});
}

export function useABTracking() {
  const sessionId = useMemo(() => getSessionId(), []);

  const trackClick = useCallback(
    (opportunityId: string, position: number) => {
      fireAndForget('click', opportunityId, sessionId, { position });
    },
    [sessionId],
  );

  const trackApplication = useCallback(
    (opportunityId: string) => {
      fireAndForget('application', opportunityId, sessionId);
    },
    [sessionId],
  );

  return { trackClick, trackApplication, sessionId };
}
