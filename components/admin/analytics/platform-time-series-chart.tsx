'use client';

import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AdminPlatformMetrics, PlatformMetricKey } from '@/lib/admin/analytics/platform-metrics';
import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import { resolveSeriesGranularity } from '@/lib/admin/analytics/period-trend';
import {
  chartXAxisTickInterval,
  compactChartAxisLabel,
} from '@/lib/admin/statistikk/chart-axis-label';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';

const SERIES_OPTIONS: Array<{ key: PlatformMetricKey; label: string; color: string }> = [
  { key: 'users', label: 'Nye brukere', color: 'hsl(var(--chart-1, 262 83% 58%))' },
  { key: 'votes', label: 'Stemmer', color: 'hsl(var(--chart-2, 142 76% 36%))' },
  { key: 'stances', label: 'Meninger', color: 'hsl(var(--chart-3, 221 83% 53%))' },
  { key: 'issues', label: 'Saker', color: 'hsl(var(--chart-4, 25 95% 53%))' },
];

type PlatformTimeSeriesChartProps = {
  series: AdminPlatformMetrics['series'];
  periodDays: AdminStatsPeriodDays;
};

export function PlatformTimeSeriesChart({ series, periodDays }: PlatformTimeSeriesChartProps) {
  const isMobile = useIsMobile();
  const usersSeriesAvailable = series.some((point) => point.users !== null);
  const [active, setActive] = useState<PlatformMetricKey[]>(
    usersSeriesAvailable ? ['users', 'votes'] : ['votes', 'stances'],
  );
  const granularity = resolveSeriesGranularity(periodDays);
  const granularityLabel = granularity === 'day' ? 'per dag' : 'per uke';
  const xInterval = chartXAxisTickInterval(series.length, isMobile);

  const visibleOptions = useMemo(
    () =>
      SERIES_OPTIONS.filter(
        (option) => option.key !== 'users' || usersSeriesAvailable,
      ),
    [usersSeriesAvailable],
  );

  const chartData = useMemo(
    () =>
      series.map((point) => ({
        name: point.label,
        users: point.users ?? 0,
        votes: point.votes,
        stances: point.stances,
        issues: point.issues,
      })),
    [series],
  );

  const allZero = series.every(
    (point) =>
      (point.users ?? 0) === 0 &&
      point.votes === 0 &&
      point.stances === 0 &&
      point.issues === 0,
  );

  if (allZero) {
    return (
      <p className="rounded-xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground" role="status">
        Ingen aktivitet i valgt periode — diagrammet vises når det finnes tall.
      </p>
    );
  }

  return (
    <div className="min-w-0 space-y-3">
      <div
        className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden"
        role="group"
        aria-label="Velg serier i diagrammet"
      >
        {visibleOptions.map((option) => {
          const selected = active.includes(option.key);
          return (
            <button
              key={option.key}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                setActive((prev) => {
                  if (prev.includes(option.key)) {
                    if (prev.length === 1) return prev;
                    return prev.filter((k) => k !== option.key);
                  }
                  return [...prev, option.key];
                });
              }}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center rounded-lg border px-3 text-sm font-medium transition-colors',
                VURDER_FOCUS_RING,
                selected
                  ? 'border-brand/40 bg-brand/10 text-foreground'
                  : 'border-border text-muted-foreground hover:bg-muted/50',
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <div className="h-64 w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-border bg-card p-2 sm:h-72 sm:p-4">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{ top: 8, right: isMobile ? 4 : 8, left: 0, bottom: isMobile ? 4 : 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" className="stroke-border/60" />
            <XAxis
              dataKey="name"
              tick={{ fontSize: isMobile ? 10 : 11 }}
              interval={xInterval}
              tickFormatter={(value: string) =>
                isMobile ? compactChartAxisLabel(String(value)) : String(value)
              }
            />
            <YAxis allowDecimals={false} tick={{ fontSize: isMobile ? 10 : 11 }} width={isMobile ? 28 : 36} />
            <Tooltip
              labelFormatter={(value) => String(value)}
              contentStyle={{
                background: 'hsl(var(--card))',
                border: '1px solid hsl(var(--border))',
                borderRadius: '0.75rem',
              }}
            />
            {!isMobile ? <Legend /> : null}
            {visibleOptions.filter((o) => active.includes(o.key)).map((option) => (
              <Line
                key={option.key}
                type="monotone"
                dataKey={option.key}
                name={option.label}
                stroke={option.color}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="text-xs text-muted-foreground">
        Utvikling {granularityLabel} — kun aggregerte tall{usersSeriesAvailable ? ', inkl. nye brukere' : ''}.
      </p>
    </div>
  );
}