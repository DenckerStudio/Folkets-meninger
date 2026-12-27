'use client';

import type { UmamiAdminDashboardData } from '@/lib/admin/analytics/umami-admin-client.shared';
import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import { formatTrendLabel } from '@/lib/admin/analytics/period-trend';
import { cn } from '@/lib/utils';

type UmamiKeyMetricsProps = {
  data: UmamiAdminDashboardData;
  periodDays: AdminStatsPeriodDays;
  stemmePlusActive?: number | null;
  /** Standard: sekundær sammenligning (ikke primær trafikkkilde). */
  variant?: 'default' | 'comparison';
};

function TrendLine({
  trendLabel,
  delta,
  invertTone = false,
}: {
  trendLabel: string;
  delta: number;
  invertTone?: boolean;
}) {
  const positive = delta > 0;
  const negative = delta < 0;
  const good = invertTone ? negative : positive;
  const bad = invertTone ? positive : negative;
  return (
    <p
      className={cn(
        'text-xs font-medium leading-snug break-words',
        good && 'text-emerald-600 dark:text-emerald-400',
        bad && 'text-amber-700 dark:text-amber-400',
        !good && !bad && 'text-muted-foreground',
      )}
    >
      {trendLabel}
    </p>
  );
}

function MetricCard({
  title,
  value,
  suffix,
  trendLabel,
  delta,
  invertTone,
}: {
  title: string;
  value: string;
  suffix?: string;
  trendLabel: string;
  delta: number;
  invertTone?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-card p-3 shadow-sm sm:p-4">
      <p className="text-xs font-medium text-muted-foreground sm:text-sm">{title}</p>
      <p className="mt-2 text-xl font-semibold tabular-nums text-foreground break-all sm:text-2xl">
        {value}
        {suffix ? (
          <span className="text-base font-medium text-muted-foreground sm:text-lg">{suffix}</span>
        ) : null}
      </p>
      <TrendLine trendLabel={trendLabel} delta={delta} invertTone={invertTone} />
    </div>
  );
}

function formatDuration(seconds: number): string {
  if (seconds < 60) {
    return `${seconds.toLocaleString('nb-NO')} s`;
  }
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (rest === 0) {
    return `${minutes.toLocaleString('nb-NO')} min`;
  }
  return `${minutes.toLocaleString('nb-NO')} min ${rest} s`;
}

export function UmamiKeyMetrics({
  data,
  periodDays,
  stemmePlusActive = null,
  variant = 'comparison',
}: UmamiKeyMetricsProps) {
  const { comparison } = data;

  return (
    <div className="min-w-0 space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-foreground">
          {variant === 'comparison' ? 'Sammenligning (Umami)' : 'Trafikk (Umami)'}
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {variant === 'comparison'
            ? `Sekundær kilde — siste ${periodDays} dager. Tall kan avvike fra Rybbit; bruk Rybbit som primær.`
            : `Siste ${periodDays} dager — anonyme aggregater fra Umami.`}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-3">
        <MetricCard
          title="Besøk"
          value={data.visits.toLocaleString('nb-NO')}
          trendLabel={formatTrendLabel(comparison.visits)}
          delta={comparison.visits.delta}
        />
        <MetricCard
          title="Unike besøkende"
          value={data.uniqueVisitors.toLocaleString('nb-NO')}
          trendLabel={formatTrendLabel(comparison.uniqueVisitors)}
          delta={comparison.uniqueVisitors.delta}
        />
        <MetricCard
          title="Sidevisninger"
          value={data.pageViews.toLocaleString('nb-NO')}
          trendLabel={formatTrendLabel(comparison.pageViews)}
          delta={comparison.pageViews.delta}
        />
        <MetricCard
          title="Fluktfrekvens"
          value={data.bounceRatePercent.toLocaleString('nb-NO')}
          suffix=" %"
          trendLabel={formatTrendLabel(comparison.bounceRatePercent)}
          delta={comparison.bounceRatePercent.delta}
          invertTone
        />
        <MetricCard
          title="Snitt besøkstid"
          value={formatDuration(data.avgVisitSeconds)}
          trendLabel={formatTrendLabel(comparison.avgVisitSeconds)}
          delta={comparison.avgVisitSeconds.delta}
        />
        {variant !== 'comparison' && typeof stemmePlusActive === 'number' ? (
          <div className="min-w-0 rounded-xl border border-border bg-card p-3 shadow-sm sm:p-4">
            <p className="text-xs font-medium text-muted-foreground sm:text-sm">Stemme+ (aktive)</p>
            <p className="mt-2 text-xl font-semibold tabular-nums text-foreground sm:text-2xl">
              {stemmePlusActive.toLocaleString('nb-NO')}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Fra databasen (nå)</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}