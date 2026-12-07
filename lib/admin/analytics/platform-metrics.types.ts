import type { AdminStatsPeriodDays, PeriodTrend } from '@/lib/admin/analytics/period-trend';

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