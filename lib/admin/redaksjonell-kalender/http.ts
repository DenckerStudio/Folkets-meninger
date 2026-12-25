import { EDITORIAL_CALENDAR_FETCH_TIMEOUT_MS } from '@/lib/admin/redaksjonell-kalender/constants';

export type ChannelFetchResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: 'not_configured' | 'unavailable' };

export async function fetchJsonWithTimeout<T>(
  url: string,
  init: RequestInit & { headers?: Record<string, string> },
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(EDITORIAL_CALENDAR_FETCH_TIMEOUT_MS),
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}