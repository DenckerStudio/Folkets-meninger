
import {
  computePeriodTrend,
  periodWindowBounds,
  type AdminStatsPeriodDays,
  type PeriodTrend,
} from '@/lib/admin/analytics/period-trend';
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
let moduleAuthRefresh: Promise<string> | null = null;
let moduleAuthLogin: Promise<string> | null = null;

export function resetUmamiAdminClientForTests(): void {
  moduleTokenCache = null;
  moduleAuthRefresh = null;
  moduleAuthLogin = null;
}

async function refreshUmamiAuthToken(
  config: UmamiAdminClientConfig,
  fetchImpl: UmamiFetchFn,
): Promise<string> {
  if (!moduleAuthRefresh) {
    moduleAuthRefresh = getUmamiAuthToken(config, fetchImpl, { forceRefresh: true }).finally(() => {
      moduleAuthRefresh = null;
    });
  }
  return moduleAuthRefresh;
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

async function acquireUmamiAuthToken(
  config: UmamiAdminClientConfig,
  fetchImpl: UmamiFetchFn,
  options?: { forceRefresh?: boolean; now?: number },
): Promise<string> {
  const now = options?.now ?? Date.now();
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

export async function getUmamiAuthToken(
  config: UmamiAdminClientConfig,
  fetchImpl: UmamiFetchFn,
  options?: { forceRefresh?: boolean; now?: number },
): Promise<string> {
  const now = options?.now ?? Date.now();
  if (!options?.forceRefresh && moduleTokenCache && moduleTokenCache.expiresAt > now) {
    return moduleTokenCache.token;
  }
  if (options?.forceRefresh) {
    return acquireUmamiAuthToken(config, fetchImpl, options);
  }
  if (!moduleAuthLogin) {
    moduleAuthLogin = acquireUmamiAuthToken(config, fetchImpl, options).finally(() => {
      moduleAuthLogin = null;
    });
  }
  return moduleAuthLogin;
}

type UmamiStatsComparisonSlice = {
  pageviews?: number;
  visitors?: number;
  visits?: number;
  bounces?: number;
  totaltime?: number;
};

type UmamiStatsResponse = UmamiStatsComparisonSlice & {
  comparison?: UmamiStatsComparisonSlice;
};

type UmamiMetricRow = { x?: string | null; y?: number };

type UmamiTimeSeriesRow = { x?: string; y?: number };

type UmamiPageviewsResponse = {
  pageviews?: UmamiTimeSeriesRow[];
  sessions?: UmamiTimeSeriesRow[];
};

type UmamiActiveResponse = {
  visitors?: number;
};

export type UmamiDistributionRow = {
  label: string;
  views: number;
};

export type UmamiTimeSeriesPoint = {
  key: string;
  label: string;
  value: number;
};

export type UmamiKpiComparisonSet = {
  visits: PeriodTrend;
  uniqueVisitors: PeriodTrend;
  pageViews: PeriodTrend;
  bounceRatePercent: PeriodTrend;
  avgVisitSeconds: PeriodTrend;
};

export type UmamiAdminDashboardData = {
  activeVisitors: number | null;
  visits: number;
  pageViews: number;
  uniqueVisitors: number;
  bounces: number;
  totalTimeSeconds: number;
  bounceRatePercent: number;
  avgVisitSeconds: number;
  comparison: UmamiKpiComparisonSet;
  pageviewSeries: UmamiTimeSeriesPoint[];
  visitSeries: UmamiTimeSeriesPoint[];
  topPages: Array<{ path: string; views: number }>;
  topSources: Array<{ source: string; views: number }>;
  entryPages: UmamiDistributionRow[];
  exitPages: UmamiDistributionRow[];
  devices: UmamiDistributionRow[];
  browsers: UmamiDistributionRow[];
  countries: UmamiDistributionRow[];
};

export type UmamiApiFailureLog = {
  endpoint: string;
  status: number | null;
  errorCode: string | null;
};

let umamiFailureLogger: ((entry: UmamiApiFailureLog) => void) | null = null;

export function setUmamiFailureLoggerForTests(
  logger: ((entry: UmamiApiFailureLog) => void) | null,
): void {
  umamiFailureLogger = logger;
}

export function logUmamiApiFailure(entry: UmamiApiFailureLog): void {
  umamiFailureLogger?.(entry);
  console.error('[umami-admin]', {
    endpoint: entry.endpoint,
    status: entry.status,
    errorCode: entry.errorCode,
  });
}

function asCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function deriveBounceRatePercent(bounces: number, visits: number): number {
  if (visits <= 0) return 0;
  return Math.round((bounces / visits) * 1000) / 10;
}

export function deriveAvgVisitSeconds(totalTimeSeconds: number, visits: number): number {
  if (visits <= 0) return 0;
  return Math.round(totalTimeSeconds / visits);
}

export function buildUmamiKpiComparison(
  current: UmamiStatsComparisonSlice,
  previous: UmamiStatsComparisonSlice,
): UmamiKpiComparisonSet {
  const visits = asCount(current.visits);
  const prevVisits = asCount(previous.visits);
  const bounces = asCount(current.bounces);
  const prevBounces = asCount(previous.bounces);
  const totalTime = asCount(current.totaltime);
  const prevTotalTime = asCount(previous.totaltime);

  const bounceRate = deriveBounceRatePercent(bounces, visits);
  const prevBounceRate = deriveBounceRatePercent(prevBounces, prevVisits);
  const avgVisitSeconds = deriveAvgVisitSeconds(totalTime, visits);
  const prevAvgVisitSeconds = deriveAvgVisitSeconds(prevTotalTime, prevVisits);

  return {
    visits: computePeriodTrend(visits, prevVisits),
    uniqueVisitors: computePeriodTrend(asCount(current.visitors), asCount(previous.visitors)),
    pageViews: computePeriodTrend(asCount(current.pageviews), asCount(previous.pageviews)),
    bounceRatePercent: computePeriodTrend(bounceRate, prevBounceRate),
    avgVisitSeconds: computePeriodTrend(avgVisitSeconds, prevAvgVisitSeconds),
  };
}

function mapMetricRows(rows: unknown): UmamiDistributionRow[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => {
      const r = row as UmamiMetricRow;
      const label = typeof r.x === 'string' && r.x.trim() ? r.x.trim() : null;
      if (!label) return null;
      return { label, views: asCount(r.y) };
    })
    .filter((row): row is UmamiDistributionRow => row !== null);
}

function mapTimeSeriesRows(rows: unknown): UmamiTimeSeriesPoint[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => {
      const r = row as UmamiTimeSeriesRow;
      const key = typeof r.x === 'string' && r.x.trim() ? r.x.trim() : null;
      if (!key) return null;
      const label = key.length > 10 ? key.slice(0, 10) : key;
      return { key, label, value: asCount(r.y) };
    })
    .filter((row): row is UmamiTimeSeriesPoint => row !== null);
}

function parseUmamiErrorCode(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const error = (body as { error?: { code?: string } }).error;
  if (error && typeof error.code === 'string' && error.code.trim()) {
    return error.code.trim();
  }
  return null;
}

export class UmamiRequestError extends Error {
  readonly endpoint: string;
  readonly status: number | null;
  readonly errorCode: string | null;

  constructor(endpoint: string, status: number | null, errorCode: string | null) {
    super('umami_request_failed');
    this.endpoint = endpoint;
    this.status = status;
    this.errorCode = errorCode;
  }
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
  const endpoint = `${path}${Object.keys(query).length ? '?' : ''}`;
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
      await refreshUmamiAuthToken(config, fetchImpl);
      return umamiGetJson(config, fetchImpl, path, query, true);
    }
    if (!res.ok) {
      let errorCode: string | null = null;
      try {
        errorCode = parseUmamiErrorCode(await res.json());
      } catch {
        // ignore parse errors
      }
      throw new UmamiRequestError(endpoint, res.status, errorCode);
    }
    return (await res.json()) as T;
  } catch (error) {
    if (error instanceof UmamiRequestError) {
      throw error;
    }
    throw new UmamiRequestError(endpoint, null, error instanceof Error ? error.name : null);
  } finally {
    clearTimeout(timeout);
  }
}

async function umamiGetJsonSafe<T>(
  config: UmamiAdminClientConfig,
  fetchImpl: UmamiFetchFn,
  path: string,
  query: Record<string, string>,
): Promise<T | null> {
  try {
    return await umamiGetJson<T>(config, fetchImpl, path, query, false);
  } catch (error) {
    if (error instanceof UmamiRequestError) {
      logUmamiApiFailure({
        endpoint: error.endpoint,
        status: error.status,
        errorCode: error.errorCode,
      });
    } else {
      logUmamiApiFailure({
        endpoint: path,
        status: null,
        errorCode: error instanceof Error ? error.name : null,
      });
    }
    return null;
  }
}

function metricsQuery(
  range: Record<string, string>,
  type: string,
): Record<string, string> {
  return {
    ...range,
    type,
    limit: String(UMAMI_METRICS_LIMIT),
  };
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

  const [
    stats,
    pageviews,
    active,
    topPagesRaw,
    topSourcesRaw,
    entryRaw,
    exitRaw,
    deviceRaw,
    browserRaw,
    countryRaw,
  ] = await Promise.all([
    umamiGetJsonSafe<UmamiStatsResponse>(config, fetchImpl, `${websiteBase}/stats`, {
      ...range,
      compare: 'prev',
    }),
    umamiGetJsonSafe<UmamiPageviewsResponse>(config, fetchImpl, `${websiteBase}/pageviews`, {
      ...range,
      unit: 'day',
    }),
    umamiGetJsonSafe<UmamiActiveResponse>(config, fetchImpl, `${websiteBase}/active`, {}),
    umamiGetJsonSafe<UmamiMetricRow[]>(
      config,
      fetchImpl,
      `${websiteBase}/metrics`,
      metricsQuery(range, 'path'),
    ),
    umamiGetJsonSafe<UmamiMetricRow[]>(
      config,
      fetchImpl,
      `${websiteBase}/metrics`,
      metricsQuery(range, 'referrer'),
    ),
    umamiGetJsonSafe<UmamiMetricRow[]>(
      config,
      fetchImpl,
      `${websiteBase}/metrics`,
      metricsQuery(range, 'entry'),
    ),
    umamiGetJsonSafe<UmamiMetricRow[]>(
      config,
      fetchImpl,
      `${websiteBase}/metrics`,
      metricsQuery(range, 'exit'),
    ),
    umamiGetJsonSafe<UmamiMetricRow[]>(
      config,
      fetchImpl,
      `${websiteBase}/metrics`,
      metricsQuery(range, 'device'),
    ),
    umamiGetJsonSafe<UmamiMetricRow[]>(
      config,
      fetchImpl,
      `${websiteBase}/metrics`,
      metricsQuery(range, 'browser'),
    ),
    umamiGetJsonSafe<UmamiMetricRow[]>(
      config,
      fetchImpl,
      `${websiteBase}/metrics`,
      metricsQuery(range, 'country'),
    ),
  ]);

  if (!stats) {
    throw new Error('umami_stats_unavailable');
  }

  const visits = asCount(stats.visits);
  const pageViews = asCount(stats.pageviews);
  const uniqueVisitors = asCount(stats.visitors);
  const bounces = asCount(stats.bounces);
  const totalTimeSeconds = asCount(stats.totaltime);
  const comparison = stats.comparison
    ? buildUmamiKpiComparison(stats, stats.comparison)
    : buildUmamiKpiComparison(stats, {});

  const topPages = mapMetricRows(topPagesRaw).map((row) => ({
    path: row.label,
    views: row.views,
  }));
  const topSources = mapMetricRows(topSourcesRaw).map((row) => ({
    source: row.label,
    views: row.views,
  }));

  const activeVisitors = parseUmamiActiveVisitors(active);

  return {
    activeVisitors,
    visits,
    pageViews,
    uniqueVisitors,
    bounces,
    totalTimeSeconds,
    bounceRatePercent: deriveBounceRatePercent(bounces, visits),
    avgVisitSeconds: deriveAvgVisitSeconds(totalTimeSeconds, visits),
    comparison,
    pageviewSeries: mapTimeSeriesRows(pageviews?.pageviews),
    visitSeries: mapTimeSeriesRows(pageviews?.sessions),
    topPages,
    topSources,
    entryPages: mapMetricRows(entryRaw),
    exitPages: mapMetricRows(exitRaw),
    devices: mapMetricRows(deviceRaw),
    browsers: mapMetricRows(browserRaw),
    countries: mapMetricRows(countryRaw),
  };
}

function parseUmamiActiveVisitors(active: UmamiActiveResponse | null): number | null {
  if (active && typeof active.visitors === 'number' && Number.isFinite(active.visitors)) {
    return active.visitors;
  }
  return null;
}

/** Sanntid — uavhengig av valgt statistikkperiode. */
export async function fetchUmamiActiveVisitors(
  config: UmamiAdminClientConfig,
  fetchImpl: UmamiFetchFn = fetch,
): Promise<number | null> {
  const websiteBase = `/api/websites/${encodeURIComponent(config.websiteId)}`;
  const active = await umamiGetJsonSafe<UmamiActiveResponse>(
    config,
    fetchImpl,
    `${websiteBase}/active`,
    {},
  );
  return parseUmamiActiveVisitors(active);
}