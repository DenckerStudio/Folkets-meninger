import {
  buildTimeBuckets,
  computePeriodTrend,
  type AdminStatsPeriodDays,
  type PeriodTrend,
} from '@/lib/admin/analytics/period-trend';
import type {
  AdminPlatformMetrics,
  PlatformMetricKey,
  PlatformMetricSummary,
  PlatformSeriesPoint,
} from '@/lib/admin/analytics/platform-metrics.types';

export type RpcMetricCounts = {
  total: number;
  current: number;
  previous: number;
};

export type PlatformMetricsRpcPayload = {
  generatedAt: string;
  periodDays: AdminStatsPeriodDays;
  metrics: Record<PlatformMetricKey, RpcMetricCounts>;
  series: Array<{
    key: string;
    users: number;
    votes: number;
    stances: number;
    issues: number;
  }>;
};

const METRIC_KEYS: PlatformMetricKey[] = ['users', 'votes', 'stances', 'issues'];

function asNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

function parseRpcMetricCounts(value: unknown): RpcMetricCounts | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  return {
    total: asNumber(row.total),
    current: asNumber(row.current),
    previous: asNumber(row.previous),
  };
}

export function mapRpcMetricSummary(counts: RpcMetricCounts): PlatformMetricSummary {
  return {
    available: true,
    total: counts.total,
    periodCount: counts.current,
    inPeriod: computePeriodTrend(counts.current, counts.previous),
  };
}

export function mergePlatformSeriesFromRpc(
  periodDays: AdminStatsPeriodDays,
  rows: PlatformMetricsRpcPayload['series'],
  now: Date = new Date(),
): PlatformSeriesPoint[] {
  const byKey = new Map(rows.map((row) => [row.key, row]));
  return buildTimeBuckets(periodDays, now).map((bucket) => {
    const row = byKey.get(bucket.key);
    return {
      key: bucket.key,
      label: bucket.label,
      users: row ? asNumber(row.users) : 0,
      votes: row ? asNumber(row.votes) : 0,
      stances: row ? asNumber(row.stances) : 0,
      issues: row ? asNumber(row.issues) : 0,
    };
  });
}

export function parsePlatformMetricsRpcPayload(
  raw: unknown,
  periodDays: AdminStatsPeriodDays,
): PlatformMetricsRpcPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const metricsRaw = row.metrics;
  if (!metricsRaw || typeof metricsRaw !== 'object') return null;

  const metrics = {} as Record<PlatformMetricKey, RpcMetricCounts>;
  for (const key of METRIC_KEYS) {
    const parsed = parseRpcMetricCounts((metricsRaw as Record<string, unknown>)[key]);
    if (!parsed) return null;
    metrics[key] = parsed;
  }

  if (!Array.isArray(row.series)) return null;
  const series = row.series.map((item) => {
    const point = item as Record<string, unknown>;
    return {
      key: typeof point.key === 'string' ? point.key : '',
      users: asNumber(point.users),
      votes: asNumber(point.votes),
      stances: asNumber(point.stances),
      issues: asNumber(point.issues),
    };
  });

  const generatedAt = typeof row.generatedAt === 'string' ? row.generatedAt : new Date().toISOString();
  const rpcPeriod = asNumber(row.periodDays);
  if (rpcPeriod !== periodDays) return null;

  return { generatedAt, periodDays, metrics, series };
}

export function mapPlatformMetricsRpcPayload(
  payload: PlatformMetricsRpcPayload,
  now: Date = new Date(),
): AdminPlatformMetrics {
  const metrics = {} as Record<PlatformMetricKey, PlatformMetricSummary>;
  for (const key of METRIC_KEYS) {
    metrics[key] = mapRpcMetricSummary(payload.metrics[key]);
  }
  return {
    ready: true,
    periodDays: payload.periodDays,
    generatedAt: payload.generatedAt,
    metrics,
    series: mergePlatformSeriesFromRpc(payload.periodDays, payload.series, now),
  };
}

export type { AdminPlatformMetrics, PlatformMetricSummary, PeriodTrend };