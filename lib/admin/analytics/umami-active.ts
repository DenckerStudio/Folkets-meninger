import 'server-only';

import { unstable_cache } from 'next/cache';
import {
  fetchUmamiActiveVisitors,
  readUmamiAdminClientConfigFromEnv,
} from '@/lib/admin/analytics/umami-admin-client.shared';
import {
  getMissingUmamiStatsEnvKeys,
  type UmamiStatsEnvKey,
} from '@/lib/admin/analytics/umami-admin-stats.shared';

export type UmamiActiveVisitorsResult =
  | { status: 'not_configured'; missingEnvKeys: UmamiStatsEnvKey[] }
  | { status: 'error' }
  | { status: 'ready'; activeVisitors: number | null };

async function loadUmamiActiveVisitorsUncached(): Promise<UmamiActiveVisitorsResult> {
  const missingEnvKeys = getMissingUmamiStatsEnvKeys();
  if (missingEnvKeys.length > 0) {
    return { status: 'not_configured', missingEnvKeys };
  }

  const config = readUmamiAdminClientConfigFromEnv();
  if (!config) {
    return { status: 'not_configured', missingEnvKeys: [...missingEnvKeys] };
  }

  try {
    const activeVisitors = await fetchUmamiActiveVisitors(config);
    return { status: 'ready', activeVisitors };
  } catch {
    return { status: 'error' };
  }
}

const cachedActive = unstable_cache(
  () => loadUmamiActiveVisitorsUncached(),
  ['admin-umami-active-visitors'],
  { revalidate: 60 },
);

export async function loadUmamiActiveVisitors(): Promise<UmamiActiveVisitorsResult> {
  return cachedActive();
}