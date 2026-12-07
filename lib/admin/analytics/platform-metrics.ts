import 'server-only';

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
import { loadAdminAnalyticsOverview, type AdminAnalyticsOverview } from '@/lib/admin/analytics/overview';
import { mapWithConcurrency } from '@/lib/admin/analytics/async-pool';

export const PLATFORM_SERIES_BUCKET_CONCURRENCY = 6;

export type PlatformMetricKey = 'users' | 'votes' | 'stances' | 'issues';

export type PlatformSeriesPoint = {
  key: string;
  label: string;
  users: number | null;
  votes: number;
  stances: number;
  issues: number;
};

export type PlatformMetricSummary = {
  available: boolean;
  total: number;
  periodCount: number | null;
  inPeriod: PeriodTrend | null;
};

export type AdminPlatformMetrics = {
  ready: boolean;
  periodDays: AdminStatsPeriodDays;
  generatedAt: string;
  metrics: Record<PlatformMetricKey, PlatformMetricSummary>;
  series: PlatformSeriesPoint[];
};

type CountSource = {
  table: string;
  timeColumn: string;
};

type CountSeriesKey = Exclude<PlatformMetricKey, 'users'>;

const METRIC_SOURCES: Record<CountSeriesKey, CountSource> = {
  votes: { table: 'poll_votes', timeColumn: 'created_at' },
  stances: { table: 'issue_stances', timeColumn: 'created_at' },
  issues: { table: 'stortinget_issues', timeColumn: 'last_synced_at' },
};

const COUNT_SERIES_KEYS: CountSeriesKey[] = ['votes', 'stances', 'issues'];

async function countBetween(
  service: SupabaseClient,
  source: CountSource,
  fromIso: string,
  toIso: string,
): Promise<number> {
  const { count, error } = await service
    .from(source.table)
    .select('*', { count: 'exact', head: true })
    .gte(source.timeColumn, fromIso)
    .lt(source.timeColumn, toIso);

  if (error) {
    const code = postgrestErrorCode(error);
    throw new Error(code ? `Telling feilet (kode ${code})` : 'Telling feilet');
  }
  return count ?? 0;
}

async function countTotal(service: SupabaseClient, source: CountSource): Promise<number> {
  const { count, error } = await service.from(source.table).select('*', { count: 'exact', head: true });
  if (error) {
    const code = postgrestErrorCode(error);
    throw new Error(code ? `Telling feilet (kode ${code})` : 'Telling feilet');
  }
  return count ?? 0;
}

function unavailableMetric(): PlatformMetricSummary {
  return { available: false, total: 0, periodCount: null, inPeriod: null };
}

function userMetricFromOverview(
  user: AdminAnalyticsOverview['user'],
  periodDays: AdminStatsPeriodDays,
): PlatformMetricSummary {
  if (!user) {
    return unavailableMetric();
  }
  if (periodDays === 7) {
    return {
      available: true,
      total: user.totalRegistered,
      periodCount: user.newLast7Days,
      inPeriod: null,
    };
  }
  return {
    available: true,
    total: user.totalRegistered,
    periodCount: null,
    inPeriod: null,
  };
}

async function loadCountMetricSummary(
  service: SupabaseClient,
  key: CountSeriesKey,
  periodDays: AdminStatsPeriodDays,
  now: Date,
): Promise<PlatformMetricSummary> {
  const source = METRIC_SOURCES[key];
  try {
    const { currentFrom, currentTo, previousFrom, previousTo } = periodWindowBounds(periodDays, now);
    const [total, current, previous] = await Promise.all([
      countTotal(service, source),
      countBetween(service, source, currentFrom.toISOString(), currentTo.toISOString()),
      countBetween(service, source, previousFrom.toISOString(), previousTo.toISOString()),
    ]);
    return {
      available: true,
      total,
      periodCount: current,
      inPeriod: computePeriodTrend(current, previous),
    };
  } catch {
    return unavailableMetric();
  }
}

async function loadSeries(
  service: SupabaseClient,
  periodDays: AdminStatsPeriodDays,
  now: Date,
): Promise<PlatformSeriesPoint[]> {
  const buckets = buildTimeBuckets(periodDays, now);

  return mapWithConcurrency(buckets, PLATFORM_SERIES_BUCKET_CONCURRENCY, async (bucket) => {
    const fromIso = bucket.start.toISOString();
    const toIso = bucket.end.toISOString();
    try {
      const counts = await Promise.all(
        COUNT_SERIES_KEYS.map((key) => countBetween(service, METRIC_SOURCES[key], fromIso, toIso)),
      );
      return {
        key: bucket.key,
        label: bucket.label,
        users: null,
        votes: counts[0] ?? 0,
        stances: counts[1] ?? 0,
        issues: counts[2] ?? 0,
      };
    } catch {
      return {
        key: bucket.key,
        label: bucket.label,
        users: null,
        votes: 0,
        stances: 0,
        issues: 0,
      };
    }
  });
}

const EMPTY_METRICS: Record<PlatformMetricKey, PlatformMetricSummary> = {
  users: unavailableMetric(),
  votes: unavailableMetric(),
  stances: unavailableMetric(),
  issues: unavailableMetric(),
};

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
      metrics: EMPTY_METRICS,
      series: [],
    };
  }

  const service = getServiceSupabase();
  const now = new Date();
  const users = userMetricFromOverview(overview.user, periodDays);

  const [votes, stances, issues, series] = await Promise.all([
    loadCountMetricSummary(service, 'votes', periodDays, now),
    loadCountMetricSummary(service, 'stances', periodDays, now),
    loadCountMetricSummary(service, 'issues', periodDays, now),
    loadSeries(service, periodDays, now),
  ]);

  return {
    ready: true,
    periodDays,
    generatedAt: now.toISOString(),
    metrics: { users, votes, stances, issues },
    series,
  };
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