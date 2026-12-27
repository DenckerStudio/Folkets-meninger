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
import type { UmamiTimeSeriesPoint } from '@/lib/admin/analytics/umami-admin-client.shared';
import type { AdminPlatformMetrics } from '@/lib/admin/analytics/platform-metrics';
import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import { resolveSeriesGranularity } from '@/lib/admin/analytics/period-trend';
import {
  chartXAxisTickInterval,
  compactChartAxisLabel,
} from '@/lib/admin/statistikk/chart-axis-label';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';

type HybridSeriesKey =
  | 'umamiVisits'
  | 'umamiPageviews'
  | 'users'
  | 'votes'
  | 'stances'
  | 'issues'
  | 'stemmePlus';

const SERIES_OPTIONS: Array<{ key: HybridSeriesKey; label: string; color: string }> = [
  { key: 'umamiVisits', label: 'Besøk (Umami)', color: 'hsl(var(--chart-5, 199 89% 48%))' },
  { key: 'umamiPageviews', label: 'Sidevisninger (Umami)', color: 'hsl(var(--chart-6, 280 65% 60%))' },
  { key: 'users', label: 'Nye brukere', color: 'hsl(var(--chart-1, 262 83% 58%))' },
  { key: 'votes', label: 'Stemmer', color: 'hsl(var(--chart-2, 142 76% 36%))' },
  { key: 'stances', label: 'Holdninger', color: 'hsl(var(--chart-3, 221 83% 53%))' },
  { key: 'issues', label: 'Saker', color: 'hsl(var(--chart-4, 25 95% 53%))' },
  { key: 'stemmePlus', label: 'Stemme+ (aktive)', color: 'hsl(var(--chart-7, 330 70% 50%))' },
];

function umamiValueByKey(series: UmamiTimeSeriesPoint[], key: string): number {
  const exact = series.find((point) => point.key === key);
  if (exact) return exact.value;
  const prefix = series.find((point) => key.startsWith(point.key) || point.key.startsWith(key));
  return prefix?.value ?? 0;
}

type HybridTimeSeriesChartProps = {
  platformSeries: AdminPlatformMetrics['series'];
  umamiVisitSeries: UmamiTimeSeriesPoint[];
  umamiPageviewSeries: UmamiTimeSeriesPoint[];
  periodDays: AdminStatsPeriodDays;
  stemmePlusActive?: number | null;
};

export function HybridTimeSeriesChart({
  platformSeries,
  umamiVisitSeries,
  umamiPageviewSeries,
  periodDays,
  stemmePlusActive = null,
}: HybridTimeSeriesChartProps) {
  const isMobile = useIsMobile();
  const usersSeriesAvailable = platformSeries.some((point) => point.users !== null);
  const stemmeSeriesAvailable = typeof stemmePlusActive === 'number';

  const [active, setActive] = useState<HybridSeriesKey[]>(['votes', 'umamiVisits']);

  const granularity = resolveSeriesGranularity(periodDays);
  const granularityLabel = granularity === 'day' ? 'per dag' : 'per uke';
  const xInterval = chartXAxisTickInterval(platformSeries.length, isMobile);

  const visibleOptions = useMemo(
    () =>
      SERIES_OPTIONS.filter((option) => {
        if (option.key === 'users' && !usersSeriesAvailable) return false;
        if (option.key === 'stemmePlus' && !stemmeSeriesAvailable) return false;
        if (option.key === 'umamiVisits' && umamiVisitSeries.length === 0) return false;
        if (option.key === 'umamiPageviews' && umamiPageviewSeries.length === 0) return false;
        return true;
      }),
    [
      usersSeriesAvailable,
      stemmeSeriesAvailable,
      umamiVisitSeries.length,
      umamiPageviewSeries.length,
    ],
  );

  const chartData = useMemo(
    () =>
      platformSeries.map((point) => ({
        name: point.label,
        umamiVisits: umamiValueByKey(umamiVisitSeries, point.key),
        umamiPageviews: umamiValueByKey(umamiPageviewSeries, point.key),
        users: point.users ?? 0,
        votes: point.votes,
        stances: point.stances,
        issues: point.issues,
        stemmePlus: stemmePlusActive ?? 0,
      })),
    [platformSeries, umamiVisitSeries, umamiPageviewSeries, stemmePlusActive],
  );

  const allZero = chartData.every((point) => {
    const platformActivity =
      point.votes > 0 ||
      point.stances > 0 ||
      point.issues > 0 ||
      (point.users ?? 0) > 0;
    const umamiActivity = point.umamiVisits > 0 || point.umamiPageviews > 0;
    const stemmeActivity = stemmeSeriesAvailable && point.stemmePlus > 0;
    return !platformActivity && !umamiActivity && !stemmeActivity;
  });

  if (allZero) {
    return (
      <p className="rounded-xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground" role="status">
        Ingen aktivitet i valgt periode — diagrammet vises når det finnes tall.
      </p>
    );
  }

  return (
    <div className="min-w-0 max-w-full space-y-3 overflow-hidden">
      <div
        className="-mx-1 flex max-w-full gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden"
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
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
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
            {visibleOptions
              .filter((o) => active.includes(o.key))
              .map((option) => (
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
        Utvikling {granularityLabel} — Umami-trafikk og plattformtall i samme diagram.
        {stemmeSeriesAvailable
          ? ' Stemme+ viser gjeldende antall aktive abonnenter (flat kurve).'
          : null}
      </p>
    </div>
  );
}