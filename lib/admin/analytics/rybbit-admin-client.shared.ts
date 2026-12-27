import type { EditorialInsightPeriodDays } from '@/lib/admin/editorial-insight/period';
import { fetchWithEditorialInsightTimeout } from '@/lib/admin/editorial-insight/server-fetch';

export const RYBBIT_ADMIN_FETCH_TIMEOUT_MS = 4_500;
export const RYBBIT_INSIGHT_TIME_ZONE = 'Europe/Oslo';
export const RYBBIT_TOP_PAGES_LIMIT = 25;

export type RybbitFetchFn = typeof fetch;

export type RybbitAdminClientConfig = {
  baseUrl: string;
  siteId: string;
  apiKey: string | null;
  privateLinkKey: string | null;
};

export type RybbitTopPageRow = {
  path: string;
  pageviews: number;
};

export type RybbitMetricRow = {
  value: string;
  count: number;
  pageviews: number;
};

export const RYBBIT_INSIGHT_ENV_KEYS = [
  'RYBBIT_LAN_URL',
  'RYBBIT_SITE_ID',
] as const;

function isSetEnv(name: string): boolean {
  return Boolean(process.env[name]?.trim());
}

export function getMissingRybbitInsightEnvKeys(): string[] {
  if (isRybbitInsightConfigured()) return [];
  const missing: string[] = [];
  if (!isSetEnv('RYBBIT_LAN_URL')) {
    missing.push('RYBBIT_LAN_URL');
  }
  const siteId =
    process.env.RYBBIT_SITE_ID?.trim() || process.env.NEXT_PUBLIC_RYBBIT_SITE_ID?.trim();
  if (!siteId) {
    missing.push('RYBBIT_SITE_ID');
  }
  const hasAuth = isSetEnv('RYBBIT_API_KEY') || isSetEnv('RYBBIT_PRIVATE_LINK_KEY');
  if (!hasAuth) {
    missing.push('RYBBIT_API_KEY');
  }
  return missing;
}

export function readRybbitAdminClientConfigFromEnv(): RybbitAdminClientConfig | null {
  const baseRaw = process.env.RYBBIT_LAN_URL?.trim();
  if (!baseRaw) return null;
  const siteId =
    process.env.RYBBIT_SITE_ID?.trim() ||
    process.env.NEXT_PUBLIC_RYBBIT_SITE_ID?.trim() ||
    null;
  if (!siteId) return null;
  const apiKey = process.env.RYBBIT_API_KEY?.trim() || null;
  const privateLinkKey = process.env.RYBBIT_PRIVATE_LINK_KEY?.trim() || null;
  if (!apiKey && !privateLinkKey) return null;
  return {
    baseUrl: baseRaw.replace(/\/+$/, ''),
    siteId,
    apiKey,
    privateLinkKey,
  };
}

export function isRybbitInsightConfigured(): boolean {
  return readRybbitAdminClientConfigFromEnv() !== null;
}

function rybbitPeriodQuery(periodDays: EditorialInsightPeriodDays): Record<string, string> {
  return {
    past_minutes_start: String(periodDays * 24 * 60),
    past_minutes_end: '0',
    time_zone: RYBBIT_INSIGHT_TIME_ZONE,
  };
}

function rybbitAuthHeaders(config: RybbitAdminClientConfig): HeadersInit {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (config.apiKey) {
    headers.Authorization = `Bearer ${config.apiKey}`;
  } else if (config.privateLinkKey) {
    headers['x-private-key'] = config.privateLinkKey;
  }
  return headers;
}

async function rybbitGetJson<T>(
  config: RybbitAdminClientConfig,
  path: string,
  query: Record<string, string>,
  fetchImpl: RybbitFetchFn,
): Promise<T | null> {
  const url = new URL(`${config.baseUrl}${path}`);
  for (const [key, value] of Object.entries(query)) {
    url.searchParams.set(key, value);
  }
  try {
    const res = await fetchWithEditorialInsightTimeout(url.toString(), {
      method: 'GET',
      headers: rybbitAuthHeaders(config),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

type RybbitPagesResponse = {
  data?: {
    data?: Array<{
      key?: string;
      pathname?: string;
      pageviews?: number;
    }>;
  };
};

type RybbitMetricResponse = {
  data?: {
    data?: Array<{
      value?: string;
      count?: number;
      pageviews?: number;
      pathname?: string;
    }>;
  };
};

function asCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export async function fetchRybbitTopPages(
  config: RybbitAdminClientConfig,
  periodDays: EditorialInsightPeriodDays,
  fetchImpl: RybbitFetchFn = fetch,
): Promise<RybbitTopPageRow[] | null> {
  const json = await rybbitGetJson<RybbitPagesResponse>(
    config,
    `/api/sites/${encodeURIComponent(config.siteId)}/pages`,
    {
      ...rybbitPeriodQuery(periodDays),
      sort: 'pageviews',
      order: 'desc',
      limit: String(RYBBIT_TOP_PAGES_LIMIT),
    },
    fetchImpl,
  );
  const rows = json?.data?.data;
  if (!Array.isArray(rows)) return null;
  return rows
    .map((row) => {
      const path = typeof row.key === 'string' && row.key.trim()
        ? row.key.trim()
        : typeof row.pathname === 'string'
          ? row.pathname.trim()
          : '';
      if (!path) return null;
      return { path, pageviews: asCount(row.pageviews) };
    })
    .filter((row): row is RybbitTopPageRow => row !== null);
}

export async function fetchRybbitMetric(
  config: RybbitAdminClientConfig,
  periodDays: EditorialInsightPeriodDays,
  parameter: string,
  fetchImpl: RybbitFetchFn = fetch,
  limit = 25,
): Promise<RybbitMetricRow[] | null> {
  const json = await rybbitGetJson<RybbitMetricResponse>(
    config,
    `/api/sites/${encodeURIComponent(config.siteId)}/metric`,
    {
      ...rybbitPeriodQuery(periodDays),
      parameter,
      limit: String(limit),
    },
    fetchImpl,
  );
  const rows = json?.data?.data;
  if (!Array.isArray(rows)) return null;
  return rows
    .map((row) => {
      const value = typeof row.value === 'string' ? row.value.trim() : '';
      if (!value) return null;
      return {
        value,
        count: asCount(row.count),
        pageviews: asCount(row.pageviews),
      };
    })
    .filter((row): row is RybbitMetricRow => row !== null);
}

export const RYBBIT_SEARCH_METRIC_PARAMETERS = [
  'search_query',
  'search',
  'query',
  'query_string',
] as const;