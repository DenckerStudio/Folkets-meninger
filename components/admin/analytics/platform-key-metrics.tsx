'use client';

import type { AdminPlatformMetrics } from '@/lib/admin/analytics/platform-metrics';
import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import { formatTrendLabel } from '@/lib/admin/analytics/period-trend';
import { cn } from '@/lib/utils';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';

const METRIC_LABELS: Record<
  keyof AdminPlatformMetrics['metrics'],
  { title: string; totalLabel: string; periodLabel: string }
> = {
  users: {
    title: 'Brukere',
    totalLabel: 'Registrerte totalt',
    periodLabel: 'Nye brukere',
  },
  votes: {
    title: 'Stemmer',
    totalLabel: 'Stemmer totalt',
    periodLabel: 'Nye stemmer',
  },
  stances: {
    title: 'Meninger',
    totalLabel: 'Holdninger totalt',
    periodLabel: 'Nye holdninger',
  },
  issues: {
    title: 'Saker',
    totalLabel: 'Saker i katalogen',
    periodLabel: 'Nye saker (synk.)',
  },
};

const UNAVAILABLE_LABEL = 'Ikke tilgjengelig';

type PlatformKeyMetricsProps = {
  data: AdminPlatformMetrics;
  periodDays: AdminStatsPeriodDays;
  onPeriodChange: (days: AdminStatsPeriodDays) => void;
  loading?: boolean;
};

function TrendBadge({ trendLabel, delta }: { trendLabel: string; delta: number }) {
  const positive = delta > 0;
  const negative = delta < 0;
  return (
    <p
      className={cn(
        'text-xs font-medium leading-snug break-words',
        positive && 'text-emerald-600 dark:text-emerald-400',
        negative && 'text-amber-700 dark:text-amber-400',
        !positive && !negative && 'text-muted-foreground',
      )}
    >
      {trendLabel}
    </p>
  );
}

export function PlatformKeyMetrics({
  data,
  periodDays,
  onPeriodChange,
  loading = false,
}: PlatformKeyMetricsProps) {
  const periods: AdminStatsPeriodDays[] = [7, 30, 90];

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <h2 className="text-sm font-semibold text-foreground">Nøkkeltall</h2>
        <div
          className="-mx-1 flex gap-1 overflow-x-auto rounded-lg border border-border bg-muted/40 p-1 [scrollbar-width:none] sm:mx-0 sm:inline-flex sm:overflow-visible [&::-webkit-scrollbar]:hidden"
          role="group"
          aria-label="Velg periode"
        >
          {periods.map((days) => {
            const selected = periodDays === days;
            return (
              <button
                key={days}
                type="button"
                disabled={loading}
                onClick={() => onPeriodChange(days)}
                className={cn(
                  'inline-flex min-h-11 shrink-0 items-center rounded-md px-3 text-sm font-medium transition-colors',
                  VURDER_FOCUS_RING,
                  selected
                    ? 'bg-card text-brand shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {days} dager
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        {(Object.keys(METRIC_LABELS) as Array<keyof typeof METRIC_LABELS>).map((key) => {
          const labels = METRIC_LABELS[key];
          const metric = data.metrics[key];
          const trendLabel =
            metric.inPeriod !== null ? formatTrendLabel(metric.inPeriod) : UNAVAILABLE_LABEL;

          return (
            <div key={key} className="min-w-0 rounded-xl border border-border bg-card p-3 shadow-sm sm:p-4">
              <p className="text-xs font-medium text-muted-foreground sm:text-sm">{labels.title}</p>
              {!metric.available ? (
                <p className="mt-2 text-lg font-medium text-muted-foreground" role="status">
                  {UNAVAILABLE_LABEL}
                </p>
              ) : (
                <>
                  <p className="mt-2 text-xl font-semibold tabular-nums text-foreground break-all sm:text-2xl">
                    {metric.periodCount === null ? (
                      <span className="text-lg font-medium text-muted-foreground">{UNAVAILABLE_LABEL}</span>
                    ) : (
                      metric.periodCount.toLocaleString('nb-NO')
                    )}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {labels.periodLabel} siste {periodDays} dager
                  </p>
                  <TrendBadge
                    trendLabel={trendLabel}
                    delta={metric.inPeriod?.delta ?? 0}
                  />
                  <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
                    {labels.totalLabel}:{' '}
                    <span className="font-medium tabular-nums text-foreground">
                      {metric.total.toLocaleString('nb-NO')}
                    </span>
                  </p>
                  {metric.periodCount === 0 ? (
                    <p className="mt-2 text-xs text-muted-foreground" role="status">
                      Ingen registrert i perioden.
                    </p>
                  ) : null}
                  {key === 'users' && periodDays !== 7 && metric.periodCount === null ? (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Periodeltell for brukere er bare tilgjengelig for 7 dager (via admin-oversikt).
                    </p>
                  ) : null}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}