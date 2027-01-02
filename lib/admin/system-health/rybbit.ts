import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import { fetchJsonWithTimeout, type FetchFn } from '@/lib/admin/system-health/fetch-json';
import type {
  SystemHealthRybbit,
  SystemHealthRybbitPeriodHours,
} from '@/lib/admin/system-health/types';

const DEFAULT_RYBBIT_ADMIN_URL = 'https://rybbit.heyklever.app';
const OSLO_TZ = 'Europe/Oslo';

type RybbitOverviewResponse = {
  data?: {
    sessions?: number;
    pageviews?: number;
    users?: number;
  };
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

export function readRybbitAdminUrl(): string {
  const validated = validateAdminToolUrl(
    process.env.RYBBIT_ADMIN_URL?.trim() ?? DEFAULT_RYBBIT_ADMIN_URL,
  );
  return validated ?? DEFAULT_RYBBIT_ADMIN_URL;
}

function formatOsloDate(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: OSLO_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function periodBounds(hours: SystemHealthRybbitPeriodHours): { startDate: string; endDate: string } {
  const end = new Date();
  const start = new Date(end.getTime() - hours * 60 * 60 * 1000);
  return {
    startDate: formatOsloDate(start),
    endDate: formatOsloDate(end),
  };
}

export async function loadSystemHealthRybbit(
  periodHours: SystemHealthRybbitPeriodHours = 24,
  fetchImpl: FetchFn = fetch,
): Promise<SystemHealthRybbit> {
  const apiKey = process.env.RYBBIT_API_KEY?.trim();
  const siteId = process.env.NEXT_PUBLIC_RYBBIT_SITE_ID?.trim();
  if (!apiKey || !siteId) {
    return { status: 'not_configured' };
  }

  const baseUrl = readRybbitApiBaseUrl();
  if (!baseUrl) {
    return { status: 'not_configured' };
  }

  const { startDate, endDate } = periodBounds(periodHours);
  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
    time_zone: OSLO_TZ,
  });
  const url = `${baseUrl}/api/sites/${encodeURIComponent(siteId)}/overview?${params.toString()}`;

  const result = await fetchJsonWithTimeout<RybbitOverviewResponse>(
    url,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
    },
    fetchImpl,
  );

  if (!result.ok) {
    return { status: 'unavailable' };
  }

  const metrics = result.data?.data;
  const validCount = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
  if (!metrics || !validCount(metrics.sessions) || !validCount(metrics.pageviews) || !validCount(metrics.users)) {
    return { status: 'unavailable' };
  }

  return {
    status: 'ready',
    adminUrl: readRybbitAdminUrl(),
    periodHours,
    dateRange: { startDate, endDate },
    sessions: metrics.sessions,
    pageviews: metrics.pageviews,
    users: metrics.users,
  };
}