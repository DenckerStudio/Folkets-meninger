import 'server-only';

import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import {
  fetchRybbitTopPages,
  readRybbitAdminClientConfigFromEnv,
} from '@/lib/admin/analytics/rybbit-admin-client.shared';
import { loadRybbitPeriodOverview } from '@/lib/admin/analytics/rybbit-period-overview';
import { mergeEditorialInsightTopPages } from '@/lib/admin/editorial-insight/merge-top-pages';
import { loadUmamiAdminStats } from '@/lib/admin/analytics/umami-admin-stats';
import type { AdminTrafficInsightsResult } from '@/lib/admin/analytics/traffic-insights.shared';

export type { AdminTrafficInsightsResult } from '@/lib/admin/analytics/traffic-insights.shared';

export async function loadAdminTrafficInsights(
  periodDays: AdminStatsPeriodDays,
): Promise<AdminTrafficInsightsResult> {
  const [overview, umami] = await Promise.all([
    loadRybbitPeriodOverview(periodDays),
    loadUmamiAdminStats(periodDays),
  ]);

  let rybbit: AdminTrafficInsightsResult['rybbit'];
  const contributions: Array<{ path: string; views: number; source: 'rybbit' | 'umami' }> = [];

  if (overview.status === 'not_configured') {
    rybbit = { status: 'not_configured' };
  } else if (overview.status === 'unavailable') {
    rybbit = { status: 'unavailable' };
  } else {
    const config = readRybbitAdminClientConfigFromEnv();
    const topPages =
      config ? await fetchRybbitTopPages(config, periodDays).catch(() => null) : null;
    const pages = topPages ?? [];
    for (const row of pages) {
      contributions.push({ path: row.path, views: row.pageviews, source: 'rybbit' });
    }
    rybbit = {
      status: 'ready',
      adminUrl: overview.adminUrl,
      sessions: overview.sessions,
      pageviews: overview.pageviews,
      users: overview.users,
      topPages: pages,
    };
  }

  if (umami.status === 'ready') {
    for (const row of umami.data.topPages) {
      contributions.push({ path: row.path, views: row.views, source: 'umami' });
    }
  }

  const mergedTopPages = mergeEditorialInsightTopPages(contributions, 15);

  return {
    periodDays,
    rybbit,
    umami,
    mergedTopPages,
  };
}