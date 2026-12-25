import { SYSTEM_HEALTH_FETCH_TIMEOUT_MS } from '@/lib/admin/system-health/types';

export type FetchJsonResult<T> =
  | { ok: true; data: T; status: number }
  | { ok: false; reason: 'timeout' | 'network' | 'http'; status?: number };

export type FetchFn = typeof fetch;

export async function fetchJsonWithTimeout<T>(
  url: string,
  init: RequestInit,
  fetchImpl: FetchFn,
  timeoutMs: number = SYSTEM_HEALTH_FETCH_TIMEOUT_MS,
): Promise<FetchJsonResult<T>> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, { ...init, signal: controller.signal });
    if (!response.ok) {
      return { ok: false, reason: 'http', status: response.status };
    }
    const data = (await response.json()) as T;
    return { ok: true, data, status: response.status };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { ok: false, reason: 'timeout' };
    }
    return { ok: false, reason: 'network' };
  } finally {
    clearTimeout(timeout);
  }
}