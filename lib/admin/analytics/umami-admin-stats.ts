import 'server-only';

import { unstable_cache } from 'next/cache';
import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import {
  loadUmamiAdminStatsUncached,
  type UmamiAdminStatsResult,
} from '@/lib/admin/analytics/umami-admin-stats.shared';

export * from '@/lib/admin/analytics/umami-admin-stats.shared';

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