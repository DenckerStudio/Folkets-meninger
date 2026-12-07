
import { periodWindowBounds, type AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import { getUmamiInternalBaseUrl } from '@/lib/analytics/umami-proxy';

export const UMAMI_ADMIN_FETCH_TIMEOUT_MS = 5_000;
export const UMAMI_ADMIN_TOKEN_TTL_MS = 23 * 60 * 60 * 1000;
export const UMAMI_METRICS_LIMIT = 10;

export type UmamiFetchFn = typeof fetch;

export type UmamiAdminClientConfig = {
  baseUrl: string;
  username: string;
  password: string;
  websiteId: string;
};

type TokenCacheEntry = {
  token: string;
  expiresAt: number;
};

let moduleTokenCache: TokenCacheEntry | null = null;

export function resetUmamiAdminClientForTests(): void {
  moduleTokenCache = null;
}

export function readUmamiAdminClientConfigFromEnv(): UmamiAdminClientConfig | null {
  const baseUrl = getUmamiInternalBaseUrl();
  const username = process.env.UMAMI_READONLY_USERNAME?.trim();
  const password = process.env.UMAMI_READONLY_PASSWORD?.trim();
  const websiteId = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID?.trim();
  if (!baseUrl || !username || !password || !websiteId) {
    return null;
  }
  return { baseUrl, username, password, websiteId };
}

function resolveTokenExpiryMs(token: string, nowMs: number): number {
  const parts = token.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1]!, 'base64url').toString('utf8')) as {
        exp?: number;
      };
      if (typeof payload.exp === 'number' && payload.exp * 1000 > nowMs) {
        return payload.exp * 1000;
      }
    } catch {
      // Fall back to fixed TTL.
    }
  }
  return nowMs + UMAMI_ADMIN_TOKEN_TTL_MS;
}

export async function loginUmami(
  config: UmamiAdminClientConfig,
  fetchImpl: UmamiFetchFn,
  signal?: AbortSignal,
): Promise<string> {
  const res = await fetchImpl(`${config.baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: config.username, password: config.password }),
    signal,
  });
  if (!res.ok) {
    throw new Error('umami_login_failed');
  }
  const body = (await res.json()) as { token?: string; requiresTwoFactor?: boolean };
  if (body.requiresTwoFactor || !body.token?.trim()) {
    throw new Error('umami_login_failed');
  }
  return body.token.trim();
}

export async function getUmamiAuthToken(
  config: UmamiAdminClientConfig,
  fetchImpl: UmamiFetchFn,
  options?: { forceRefresh?: boolean; now?: number },
): Promise<string> {
  const now = options?.now ?? Date.now();
  if (!options?.forceRefresh && moduleTokenCache && moduleTokenCache.expiresAt > now) {
    return moduleTokenCache.token;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UMAMI_ADMIN_FETCH_TIMEOUT_MS);
  try {
    const token = await loginUmami(config, fetchImpl, controller.signal);
    moduleTokenCache = {
      token,
      expiresAt: resolveTokenExpiryMs(token, now),
    };
    return token;
  } finally {
    clearTimeout(timeout);
  }
}

type UmamiStatsResponse = {
  pageviews?: number;
  visitors?: number;
  visits?: number;
};

type UmamiMetricRow = { x?: string | null; y?: number };

type UmamiPageviewsResponse = {
  pageviews?: Array<{ x?: string; y?: number }>;
};

export type UmamiAdminDashboardData = {
  visits: number;
  pageViews: number;
  uniqueVisitors: number;
  topPages: Array<{ path: string; views: number }>;
  topSources: Array<{ source: string; views: number }>;
};

function asCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function mapMetricRows(rows: unknown): Array<{ label: string; views: number }> {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => {
      const r = row as UmamiMetricRow;
      const label = typeof r.x === 'string' && r.x.trim() ? r.x.trim() : null;
      if (!label) return null;
      return { label, views: asCount(r.y) };
    })
    .filter((row): row is { label: string; views: number } => row !== null);
}

async function umamiGetJson<T>(
  config: UmamiAdminClientConfig,
  fetchImpl: UmamiFetchFn,
  path: string,
  query: Record<string, string>,
  retried: boolean,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UMAMI_ADMIN_FETCH_TIMEOUT_MS);
  try {
    const token = await getUmamiAuthToken(config, fetchImpl);
    const url = new URL(`${config.baseUrl}${path}`);
    for (const [key, value] of Object.entries(query)) {
      url.searchParams.set(key, value);
    }
    const res = await fetchImpl(url.toString(), {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      signal: controller.signal,
    });
    if (res.status === 401 && !retried) {
      moduleTokenCache = null;
      return umamiGetJson(config, fetchImpl, path, query, true);
    }
    if (!res.ok) {
      throw new Error('umami_request_failed');
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchUmamiAdminDashboard(
  config: UmamiAdminClientConfig,
  periodDays: AdminStatsPeriodDays,
  fetchImpl: UmamiFetchFn = fetch,
  now: Date = new Date(),
): Promise<UmamiAdminDashboardData> {
  const { currentFrom, currentTo } = periodWindowBounds(periodDays, now);
  const range = {
    startAt: String(currentFrom.getTime()),
    endAt: String(currentTo.getTime()),
  };
  const websiteBase = `/api/websites/${encodeURIComponent(config.websiteId)}`;

  const stats = await umamiGetJson<UmamiStatsResponse>(
    config,
    fetchImpl,
    `${websiteBase}/stats`,
    range,
    false,
  );
  await umamiGetJson<UmamiPageviewsResponse>(config, fetchImpl, `${websiteBase}/pageviews`, {
    ...range,
    unit: 'day',
  }, false);
  const topPagesRaw = await umamiGetJson<UmamiMetricRow[]>(config, fetchImpl, `${websiteBase}/metrics`, {
    ...range,
    type: 'path',
    limit: String(UMAMI_METRICS_LIMIT),
  }, false);
  const topSourcesRaw = await umamiGetJson<UmamiMetricRow[]>(config, fetchImpl, `${websiteBase}/metrics`, {
    ...range,
    type: 'referrer',
    limit: String(UMAMI_METRICS_LIMIT),
  }, false);

  const topPages = mapMetricRows(topPagesRaw).map((row) => ({
    path: row.label,
    views: row.views,
  }));
  const topSources = mapMetricRows(topSourcesRaw).map((row) => ({
    source: row.label,
    views: row.views,
  }));

  return {
    visits: asCount(stats.visits),
    pageViews: asCount(stats.pageviews),
    uniqueVisitors: asCount(stats.visitors),
    topPages,
    topSources,
  };
}