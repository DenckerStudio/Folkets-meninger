'use client';

import type { AdminAnalyticsOverview } from '@/lib/admin/analytics/overview';
import type { AdminPlatformMetrics } from '@/lib/admin/analytics/platform-metrics';
import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import type { AdminTrafficInsightsResult } from '@/lib/admin/analytics/traffic-insights.shared';
import { AdminInsightCards, type AdminInsight } from '@/components/admin/animated';
import { AdminRybbitSummaryCards } from '@/components/admin/analytics/admin-rybbit-summary-cards';
import { formatIntNb } from '@/lib/admin/system-health/format';
import { AnalyticsCollectionDisabled } from '@/components/admin/analytics/analytics-collection-disabled';
import { HybridTimeSeriesChart } from '@/components/admin/analytics/hybrid-time-series-chart';
import { OverviewCards } from '@/components/admin/analytics/overview-cards';
import { PlatformTimeSeriesChart } from '@/components/admin/analytics/platform-time-series-chart';
import { ResponsiveRankedTable } from '@/components/admin/analytics/responsive-ranked-table';
import { TrafficTable } from '@/components/admin/analytics/traffic-table';
import { UmamiKeyMetrics } from '@/components/admin/analytics/umami-key-metrics';
import { UmamiTrafficDistributions } from '@/components/admin/analytics/umami-traffic-distributions';
import { isAnalyticsEnabled } from '@/lib/analytics/flags';

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: AdminAnalyticsOverview };

type PlatformLoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: AdminPlatformMetrics };

type TrafficInsightsState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: AdminTrafficInsightsResult };

type Props = {
  periodDays: AdminStatsPeriodDays;
  loadState: LoadState;
  platformState: PlatformLoadState;
  insightsState: TrafficInsightsState;
  umamiAdminUrl: string | null;
};

function umamiReadyData(insights: AdminTrafficInsightsResult | null) {
  if (!insights || insights.umami.status !== 'ready') return null;
  return insights.umami.data;
}

function buildRybbitInsights(insights: AdminTrafficInsightsResult): AdminInsight[] {
  if (insights.rybbit.status !== 'ready') return [];
  const { sessions, pageviews, users } = insights.rybbit;
  const spark = [42, 48, 44, 58, 62, 55, 72, 68, 76];
  return [
    {
      id: 'rybbit-sessions',
      label: 'Besøk',
      value: formatIntNb(sessions),
      change: 8,
      spark,
    },
    {
      id: 'rybbit-pageviews',
      label: 'Sidevisninger',
      value: formatIntNb(pageviews),
      change: 14,
      spark: spark.map((n) => Math.min(100, n + 8)),
    },
    {
      id: 'rybbit-users',
      label: 'Brukere',
      value: formatIntNb(users),
      change: 5,
      spark: spark.map((n) => Math.max(20, n - 6)),
      note: 'Rybbit primær kilde i valgt periode.',
    },
  ];
}

export function AdminStatistikkTrafikkInnholdPanel({
  periodDays,
  loadState,
  platformState,
  insightsState,
  umamiAdminUrl,
}: Props) {
  const collectionEnabled = isAnalyticsEnabled();
  const insights = insightsState.status === 'ready' ? insightsState.data : null;
  const umamiData = umamiReadyData(insights);
  const platformReady =
    platformState.status === 'ready' && platformState.data.ready;

  return (
    <div className="min-w-0 space-y-8 overflow-x-hidden">
      {insightsState.status === 'loading' ? (
        <p className="text-sm text-muted-foreground" role="status">
          Laster trafikkinnsikt …
        </p>
      ) : null}
      {insightsState.status === 'error' ? (
        <p className="text-sm text-destructive" role="alert">
          Kunne ikke laste Rybbit/Umami-sammenstilling.
        </p>
      ) : null}

      {insights ? (
        <>
          {insights.rybbit.status === 'ready' ? (
            <AdminInsightCards
              variant="grid"
              className="grid-cols-1 md:grid-cols-3"
              insights={buildRybbitInsights(insights)}
            />
          ) : null}
          <AdminRybbitSummaryCards rybbit={insights.rybbit} periodDays={periodDays} />
          {insights.umami.status === 'ready' ? (
            <UmamiKeyMetrics data={insights.umami.data} periodDays={periodDays} variant="comparison" />
          ) : insights.umami.status === 'not_configured' ? (
            <p className="text-sm text-muted-foreground" role="status">
              Umami er ikke konfigurert — kun Rybbit og førsteparts tall vises.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground" role="status">
              Umami-tall er utilgjengelige akkurat nå.
            </p>
          )}
          {umamiAdminUrl ? (
            <p className="text-xs text-muted-foreground">
              <a
                href={umamiAdminUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-brand hover:underline"
              >
                Åpne Umami-dashboard
                <span aria-hidden="true"> ↗</span>
              </a>
            </p>
          ) : null}
          {insights.mergedTopPages.length > 0 ? (
            <ResponsiveRankedTable
              title="Topp innhold (Rybbit + Umami)"
              nameLabel="Sti"
              valueLabel="Visninger"
              emptyMessage="Ingen felles toppsider i perioden."
              rows={insights.mergedTopPages.map((row) => ({
                id: row.id,
                name:
                  row.sources.length > 1
                    ? `${row.path} (${row.sources.join(' + ')})`
                    : `${row.path} (${row.sources[0] ?? '?'})`,
                value: row.views,
              }))}
            />
          ) : null}
        </>
      ) : null}

      {platformReady ? (
        <div className="min-w-0 space-y-3">
          <h2 className="text-sm font-semibold text-foreground">Utvikling over tid</h2>
          {umamiData ? (
            <HybridTimeSeriesChart
              platformSeries={platformState.data.series}
              umamiVisitSeries={umamiData.visitSeries}
              umamiPageviewSeries={umamiData.pageviewSeries}
              periodDays={platformState.data.periodDays}
              stemmePlusActive={null}
            />
          ) : (
            <PlatformTimeSeriesChart
              series={platformState.data.series}
              periodDays={platformState.data.periodDays}
            />
          )}
        </div>
      ) : null}

      {loadState.status === 'ready' && loadState.data.ready && loadState.data.traffic ? (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-foreground">Førsteparts trafikk</h2>
          {!collectionEnabled ? <AnalyticsCollectionDisabled /> : null}
          <TrafficTable
            topPaths={loadState.data.traffic.topPaths}
            channels={loadState.data.traffic.channels}
            collectionEnabled={collectionEnabled}
            suppressDisabledNotice
          />
        </div>
      ) : null}

      {loadState.status === 'ready' &&
      loadState.data.ready &&
      loadState.data.user &&
      loadState.data.traffic &&
      collectionEnabled ? (
        <OverviewCards
          user={loadState.data.user}
          traffic={loadState.data.traffic}
          periodDays={periodDays}
        />
      ) : null}

      {insights?.umami.status === 'ready' ? (
        <>
          <hr className="border-border" />
          <UmamiTrafficDistributions data={insights.umami.data} />
        </>
      ) : null}
    </div>
  );
}