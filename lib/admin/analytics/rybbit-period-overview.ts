import 'server-only';

import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import { fetchJsonWithTimeout, type FetchFn } from '@/lib/admin/system-health/fetch-json';
import { readRybbitAdminUrl } from '@/lib/admin/system-health/rybbit';
import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';

const OSLO_TZ = 'Europe/Oslo';
const DEFAULT_RYBBIT_ADMIN_URL = 'https://rybbit.heyklever.app';

type RybbitOverviewResponse = {
  data?: {
    sessions?: number;
    pageviews?: number;
    users?: number;
  };
};

export type RybbitPeriodOverview =
  | { status: 'not_configured' }
  | { status: 'unavailable' }
  | {
      status: 'ready';
      adminUrl: string;
      periodDays: AdminStatsPeriodDays;
      sessions: number;
      pageviews: number;
      users: number;
    };

function readRybbitApiBaseUrl(): string | null {
  const candidates = [
    process.env.RYBBIT_API_URL?.trim(),
    process.env.RYBBIT_LAN_URL?.trim(),
    process.env.RYBBIT_ADMIN_URL?.trim(),
  ];
  for (const raw of candidates) {
    const validated = validateAdminToolUrl(raw ?? DEFAULT_RYBBIT_ADMIN_URL);
    if (validated) return validated.replace(/\/+$/, '');
  }
  return validateAdminToolUrl(DEFAULT_RYBBIT_ADMIN_URL)?.replace(/\/+$/, '') ?? null;
}

function formatOsloDate(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: OSLO_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function periodBoundsDays(periodDays: AdminStatsPeriodDays): { startDate: string; endDate: string } {
  const end = new Date();
  const start = new Date(end.getTime() - periodDays * 24 * 60 * 60 * 1000);
  return {
    startDate: formatOsloDate(start),
    endDate: formatOsloDate(end),
  };
}

export async function loadRybbitPeriodOverview(
  periodDays: AdminStatsPeriodDays,
  fetchImpl: FetchFn = fetch,
): Promise<RybbitPeriodOverview> {
  const apiKey = process.env.RYBBIT_API_KEY?.trim();
  const privateKey = process.env.RYBBIT_PRIVATE_LINK_KEY?.trim();
  const siteId =
    process.env.RYBBIT_SITE_ID?.trim() || process.env.NEXT_PUBLIC_RYBBIT_SITE_ID?.trim();
  if ((!apiKey && !privateKey) || !siteId) {
    return { status: 'not_configured' };
  }

  const baseUrl = readRybbitApiBaseUrl();
  if (!baseUrl) {
    return { status: 'not_configured' };
  }

  const { startDate, endDate } = periodBoundsDays(periodDays);
  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
    time_zone: OSLO_TZ,
  });
  const url = `${baseUrl}/api/sites/${encodeURIComponent(siteId)}/overview?${params.toString()}`;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  } else if (privateKey) {
    headers['x-private-key'] = privateKey;
  }

  const result = await fetchJsonWithTimeout<RybbitOverviewResponse>(
    url,
    { method: 'GET', headers },
    fetchImpl,
  );

  if (!result.ok || !result.data.data) {
    return { status: 'unavailable' };
  }

  const metrics = result.data.data;
  return {
    status: 'ready',
    adminUrl: readRybbitAdminUrl(),
    periodDays,
    sessions: metrics.sessions ?? 0,
    pageviews: metrics.pageviews ?? 0,
    users: metrics.users ?? 0,
  };
}