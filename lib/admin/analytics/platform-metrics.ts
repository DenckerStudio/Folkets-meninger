import { unstable_cache } from 'next/cache';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getServiceSupabase } from '@/lib/supabase';
import { postgrestErrorCode } from '@/lib/admin/postgrest-error';
import {
  buildTimeBuckets,
  computePeriodTrend,
  periodWindowBounds,
  type AdminStatsPeriodDays,
  type PeriodTrend,
} from '@/lib/admin/analytics/period-trend';
import { loadAdminAnalyticsOverview } from '@/lib/admin/analytics/overview';

export type PlatformMetricKey = 'users' | 'votes' | 'stances' | 'issues';

export type PlatformSeriesPoint = {
  key: string;
  label: string;
  users: number;
  votes: number;
  stances: number;
  issues: number;
};

export type PlatformMetricSummary = {
  total: number;
  inPeriod: PeriodTrend;
};

export type AdminPlatformMetrics = {
  ready: boolean;
  periodDays: AdminStatsPeriodDays;
  generatedAt: string;
  metrics: Record<PlatformMetricKey, PlatformMetricSummary>;
  series: PlatformSeriesPoint[];
};

type CountSource =
  | { kind: 'public'; table: string; timeColumn: string }
  | { kind: 'auth'; table: 'users'; timeColumn: 'created_at' };

async function countBetween(
  service: SupabaseClient,
  source: CountSource,
  fromIso: string,
  toIso: string,
): Promise<number> {
  const base =
    source.kind === 'auth'
      ? service.schema('auth').from(source.table)
      : service.from(source.table);

  const { count, error } = await base
    .select('*', { count: 'exact', head: true })
    .gte(source.timeColumn, fromIso)
    .lt(source.timeColumn, toIso);

  if (error) {
    const code = postgrestErrorCode(error);
    throw new Error(
      code ? `Telling feilet (kode ${code})` : 'Telling feilet',
    );
  }
  return count ?? 0;
}

async function countTotal(service: SupabaseClient, source: CountSource): Promise<number> {
  const base =
    source.kind === 'auth'
      ? service.schema('auth').from(source.table)
      : service.from(source.table);
  const { count, error } = await base.select('*', { count: 'exact', head: true });
  if (error) {
    const code = postgrestErrorCode(error);
    throw new Error(code ? `Telling feilet (kode ${code})` : 'Telling feilet');
  }
  return count ?? 0;
}

const METRIC_SOURCES: Record<PlatformMetricKey, CountSource> = {
  users: { kind: 'auth', table: 'users', timeColumn: 'created_at' },
  votes: { kind: 'public', table: 'poll_votes', timeColumn: 'created_at' },
  stances: { kind: 'public', table: 'issue_stances', timeColumn: 'created_at' },
  issues: { kind: 'public', table: 'stortinget_issues', timeColumn: 'last_synced_at' },
};

async function loadMetricSummary(
  service: SupabaseClient,
  key: PlatformMetricKey,
  periodDays: AdminStatsPeriodDays,
  now: Date,
  totalOverride?: number,
): Promise<PlatformMetricSummary> {
  const source = METRIC_SOURCES[key];
  const { currentFrom, currentTo, previousFrom, previousTo } = periodWindowBounds(periodDays, now);
  const [total, current, previous] = await Promise.all([
    totalOverride ?? countTotal(service, source),
    countBetween(service, source, currentFrom.toISOString(), currentTo.toISOString()),
    countBetween(service, source, previousFrom.toISOString(), previousTo.toISOString()),
  ]);
  return {
    total,
    inPeriod: computePeriodTrend(current, previous),
  };
}

async function loadSeries(
  service: SupabaseClient,
  periodDays: AdminStatsPeriodDays,
  now: Date,
): Promise<PlatformSeriesPoint[]> {
  const buckets = buildTimeBuckets(periodDays, now);
  const keys: PlatformMetricKey[] = ['users', 'votes', 'stances', 'issues'];

  const points: PlatformSeriesPoint[] = [];
  for (const bucket of buckets) {
    const fromIso = bucket.start.toISOString();
    const toIso = bucket.end.toISOString();
    const counts = await Promise.all(
      keys.map((key) => countBetween(service, METRIC_SOURCES[key], fromIso, toIso)),
    );
    points.push({
      key: bucket.key,
      label: bucket.label,
      users: counts[0] ?? 0,
      votes: counts[1] ?? 0,
      stances: counts[2] ?? 0,
      issues: counts[3] ?? 0,
    });
  }
  return points;
}

async function loadAdminPlatformMetricsUncached(
  adminUserId: string,
  periodDays: AdminStatsPeriodDays,
): Promise<AdminPlatformMetrics> {
  const overview = await loadAdminAnalyticsOverview(adminUserId);
  if (!overview.ready || !overview.user) {
    return {
      ready: false,
      periodDays,
      generatedAt: new Date().toISOString(),
      metrics: {
        users: { total: 0, inPeriod: computePeriodTrend(0, 0) },
        votes: { total: 0, inPeriod: computePeriodTrend(0, 0) },
        stances: { total: 0, inPeriod: computePeriodTrend(0, 0) },
        issues: { total: 0, inPeriod: computePeriodTrend(0, 0) },
      },
      series: [],
    };
  }

  const service = getServiceSupabase();
  const now = new Date();
  try {
    const [users, votes, stances, issues, series] = await Promise.all([
      loadMetricSummary(service, 'users', periodDays, now, overview.user.totalRegistered),
      loadMetricSummary(service, 'votes', periodDays, now),
      loadMetricSummary(service, 'stances', periodDays, now),
      loadMetricSummary(service, 'issues', periodDays, now),
      loadSeries(service, periodDays, now),
    ]);

    return {
      ready: true,
      periodDays,
      generatedAt: now.toISOString(),
      metrics: { users, votes, stances, issues },
      series,
    };
  } catch {
    throw new Error('Kunne ikke laste plattformtall');
  }
}

function getCachedLoader(periodDays: AdminStatsPeriodDays) {
  return unstable_cache(
    (adminUserId: string) => loadAdminPlatformMetricsUncached(adminUserId, periodDays),
    ['admin-platform-metrics', String(periodDays)],
    { revalidate: 300 },
  );
}

const cacheByPeriod: Record<AdminStatsPeriodDays, ReturnType<typeof getCachedLoader>> = {
  7: getCachedLoader(7),
  30: getCachedLoader(30),
  90: getCachedLoader(90),
};

export async function loadAdminPlatformMetrics(
  adminUserId: string,
  periodDays: AdminStatsPeriodDays,
): Promise<AdminPlatformMetrics> {
  return cacheByPeriod[periodDays](adminUserId);
}

export { computePeriodTrend };