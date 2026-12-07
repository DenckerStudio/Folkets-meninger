import { unstable_cache } from 'next/cache';
import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import {
  fetchUmamiAdminDashboard,
  readUmamiAdminClientConfigFromEnv,
  type UmamiAdminDashboardData,
  type UmamiFetchFn,
} from '@/lib/admin/analytics/umami-admin-client';

export type UmamiAdminStatsPayload = UmamiAdminDashboardData;

export type UmamiAdminStatsNotConfigured = {
  status: 'not_configured';
  missingEnvKeys: UmamiStatsEnvKey[];
};

export type UmamiAdminStatsError = {
  status: 'error';
};

export type UmamiAdminStatsReady = {
  status: 'ready';
  periodDays: AdminStatsPeriodDays;
  data: UmamiAdminStatsPayload;
};

export type UmamiAdminStatsResult =
  | UmamiAdminStatsNotConfigured
  | UmamiAdminStatsError
  | UmamiAdminStatsReady;

export const UMAMI_STATS_ENV_KEYS = [
  'UMAMI_INTERNAL_URL',
  'UMAMI_READONLY_USERNAME',
  'UMAMI_READONLY_PASSWORD',
  'NEXT_PUBLIC_UMAMI_WEBSITE_ID',
] as const;

export type UmamiStatsEnvKey = (typeof UMAMI_STATS_ENV_KEYS)[number];

function isSetEnv(name: string): boolean {
  return Boolean(process.env[name]?.trim());
}

export function getMissingUmamiStatsEnvKeys(): UmamiStatsEnvKey[] {
  return UMAMI_STATS_ENV_KEYS.filter((key) => !isSetEnv(key));
}

export function isUmamiStatsEnvConfigured(): boolean {
  return getMissingUmamiStatsEnvKeys().length === 0;
}

async function loadUmamiAdminStatsUncached(
  periodDays: AdminStatsPeriodDays,
  fetchImpl: UmamiFetchFn = fetch,
): Promise<UmamiAdminStatsResult> {
  const missingEnvKeys = getMissingUmamiStatsEnvKeys();
  if (missingEnvKeys.length > 0) {
    return { status: 'not_configured', missingEnvKeys };
  }

  const config = readUmamiAdminClientConfigFromEnv();
  if (!config) {
    return { status: 'not_configured', missingEnvKeys: [...UMAMI_STATS_ENV_KEYS] };
  }

  try {
    const data = await fetchUmamiAdminDashboard(config, periodDays, fetchImpl);
    return { status: 'ready', periodDays, data };
  } catch {
    return { status: 'error' };
  }
}

function getCachedUmamiLoader(periodDays: AdminStatsPeriodDays) {
  return unstable_cache(
    () => loadUmamiAdminStatsUncached(periodDays),
    ['admin-umami-stats', String(periodDays)],
    { revalidate: 300 },
  );
}

const cacheByPeriod: Record<AdminStatsPeriodDays, ReturnType<typeof getCachedUmamiLoader>> = {
  7: getCachedUmamiLoader(7),
  30: getCachedUmamiLoader(30),
  90: getCachedUmamiLoader(90),
};

export async function loadUmamiAdminStats(
  periodDays: AdminStatsPeriodDays,
): Promise<UmamiAdminStatsResult> {
  return cacheByPeriod[periodDays]();
}

/** Testbar variant uten Next-cache. */
export async function loadUmamiAdminStatsDirect(
  periodDays: AdminStatsPeriodDays,
  fetchImpl: UmamiFetchFn,
): Promise<UmamiAdminStatsResult> {
  return loadUmamiAdminStatsUncached(periodDays, fetchImpl);
}