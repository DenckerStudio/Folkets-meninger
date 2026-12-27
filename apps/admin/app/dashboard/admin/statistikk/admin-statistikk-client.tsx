'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import { Download } from 'lucide-react';
import type { AdminAnalyticsOverview } from '@/lib/admin/analytics/overview';
import type { AdminHttpErrorsOverview } from '@/lib/admin/analytics/http-errors';
import type { AdminPlatformMetrics } from '@/lib/admin/analytics/platform-metrics';
import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import type { UmamiAdminStatsResult } from '@/lib/admin/analytics/umami-admin-stats';
import { OverviewCards } from '@/components/admin/analytics/overview-cards';
import { ShareLinksTable } from '@/components/admin/analytics/share-links-table';
import { TrafficTable } from '@/components/admin/analytics/traffic-table';
import { ErrorsPanel } from '@/components/admin/analytics/errors-panel';
import { AnalyticsCollectionDisabled } from '@/components/admin/analytics/analytics-collection-disabled';
import { PlatformKeyMetrics } from '@/components/admin/analytics/platform-key-metrics';
import { PlatformTimeSeriesChart } from '@/components/admin/analytics/platform-time-series-chart';
import { AdminStatsPeriodPicker } from '@/components/admin/analytics/admin-stats-period-picker';
import { AdminStatistikkVerktoyPanel } from '@/components/admin/analytics/admin-statistikk-verktoy-panel';
import { UmamiActiveBadge } from '@/components/admin/analytics/umami-active-badge';
import { useUmamiActiveVisitors } from '@/components/admin/analytics/use-umami-active-visitors';
import type {
  AdminAnalyticsEmbedToolConfig,
  AdminAnalyticsEmbedToolId,
} from '@/lib/admin/analytics/admin-analytics-embed-tools';
import type { AdminOpsToolConfig, AdminOpsToolId } from '@/lib/admin/ops-tools/admin-ops-tools-config';
import type { AdminStatistikkTabAction } from '@/lib/admin/analytics/recommendation-actions';
import { UmamiKeyMetrics } from '@/components/admin/analytics/umami-key-metrics';
import { UmamiTrafficDistributions } from '@/components/admin/analytics/umami-traffic-distributions';
import { HybridTimeSeriesChart } from '@/components/admin/analytics/hybrid-time-series-chart';
import { UmamiEmbedPanel } from '@/components/admin/analytics/umami-embed-panel';
import {
  AdminRecommendationsCard,
  type AdminRecommendationsCardState,
} from '@/components/admin/analytics/admin-recommendations-card';
import type { AdminRecommendationsLoadResult } from '@/lib/admin/analytics/recommendations.types';
import { ResponsiveRankedTable } from '@/components/admin/analytics/responsive-ranked-table';
import { AdminBackLink } from '@/admin-components/admin-app-shell';
import { AdminTrafficErrorsStrip } from '@/components/admin/system-health/admin-traffic-errors-strip';
import { AdminN8nDriftStrip } from '@/components/admin/system-health/admin-n8n-drift-strip';
import { isAnalyticsEnabled } from '@/lib/analytics/flags';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { PUBLIC_STATS_DISCLAIMER } from '@/lib/government-stats/snapshot';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

const STAT_TABS = [
  { id: 'oversikt', label: 'Oversikt' },
  { id: 'trafikk', label: 'Trafikk' },
  { id: 'umami', label: 'Umami' },
  { id: 'deling', label: 'Deling' },
  { id: 'feil', label: 'Feil' },
  { id: 'verktoy', label: 'Verktøy' },
  { id: 'eksport', label: 'Eksport' },
] as const;

type StatTabId = (typeof STAT_TABS)[number]['id'];

function parseInitialStatTab(value: string | null | undefined): StatTabId {
  if (value && STAT_TABS.some((tab) => tab.id === value)) {
    return value as StatTabId;
  }
  return 'oversikt';
}

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: AdminAnalyticsOverview };

type PlatformLoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: AdminPlatformMetrics };

function BlogPathsInline({
  blogPaths,
  collectionEnabled,
}: {
  blogPaths: NonNullable<AdminAnalyticsOverview['traffic']>['blogPaths'];
  collectionEnabled: boolean;
}) {
  if (!collectionEnabled) {
    return null;
  }
  if (blogPaths.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Ingen bloggvisninger ennå.
      </p>
    );
  }
  return (
    <ResponsiveRankedTable
      title="Bloggstiene"
      nameLabel="Sti"
      valueLabel="Visninger"
      rows={blogPaths.map((row) => ({
        id: row.path,
        name: row.path,
        value: row.views,
      }))}
    />
  );
}

function ExportPanel({
  downloading,
  onDownloadCsv,
}: {
  downloading: boolean;
  onDownloadCsv: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-foreground">
        {PUBLIC_STATS_DISCLAIMER}
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onDownloadCsv}
          disabled={downloading}
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-brand-foreground hover:bg-brand/90 disabled:opacity-50',
            VURDER_FOCUS_RING,
          )}
        >
          <Download className="w-4 h-4" />
          {downloading ? 'Laster ned…' : 'Last ned CSV'}
        </button>
        <a
          href="/api/admin/government-stats/export?format=json&limit=200"
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted/50',
            VURDER_FOCUS_RING,
          )}
        >
          JSON (krever innlogging)
        </a>
        <PublicSiteLink
          href={routes.innsikt}
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted/50',
            VURDER_FOCUS_RING,
          )}
        >
          Offentlig innsikt-side →
        </PublicSiteLink>
      </div>
    </div>
  );
}

type UmamiLoadState =
  | { status: 'loading' }
  | { status: 'ready'; data: UmamiAdminStatsResult };

type RecommendationsLoadState = AdminRecommendationsCardState;

function umamiReadyData(umamiState: UmamiLoadState) {
  if (umamiState.status !== 'ready' || umamiState.data.status !== 'ready') {
    return null;
  }
  return umamiState.data.data;
}

function OversiktPanel({
  platformState,
  periodDays,
  onPeriodChange,
  loadState,
  umamiState,
  recommendationsState,
  stemmePlusActive,
  activeVisitors,
  activeVisitorsLoading,
  onRecommendationStatTab,
}: {
  platformState: PlatformLoadState;
  periodDays: AdminStatsPeriodDays;
  onPeriodChange: (days: AdminStatsPeriodDays) => void;
  loadState: LoadState;
  umamiState: UmamiLoadState;
  recommendationsState: RecommendationsLoadState;
  stemmePlusActive: number | null;
  activeVisitors: number | null;
  activeVisitorsLoading: boolean;
  onRecommendationStatTab: (tab: AdminStatistikkTabAction) => void;
}) {
  const trafficCollectionEnabled = isAnalyticsEnabled();
  const umamiData = umamiReadyData(umamiState);
  const umamiLoading = umamiState.status === 'loading';
  const umamiErrored =
    umamiState.status === 'ready' &&
    (umamiState.data.status === 'error' || umamiState.data.status === 'not_configured');
  const platformLoading = platformState.status === 'loading';
  const platformReady =
    platformState.status === 'ready' && platformState.data.ready;

  return (
    <div className="min-w-0 space-y-6 overflow-x-hidden">
      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-foreground">Eksterne tall (Rybbit og GlitchTip)</h2>
        <AdminTrafficErrorsStrip />
      </div>
      <div className="flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-muted/20 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <UmamiActiveBadge count={activeVisitors} loading={activeVisitorsLoading} />
          <AdminStatsPeriodPicker
            periodDays={periodDays}
            onPeriodChange={onPeriodChange}
            loading={platformLoading || umamiLoading}
          />
        </div>
        {platformReady ? (
          <p className="text-xs text-muted-foreground sm:text-right">
            Tall for valgt periode ({periodDays} dager). Umami og database oppdateres ved periodeskifte.
          </p>
        ) : null}
      </div>

      {umamiLoading ? (
        <p className="text-sm text-muted-foreground" role="status">
          Laster trafikktall fra Umami …
        </p>
      ) : null}
      {umamiErrored ? (
        <p className="text-sm text-destructive" role="alert">
          Kunne ikke hente alle Umami-tall. Plattformtall vises som normalt.
        </p>
      ) : null}

      <div className="grid min-w-0 gap-6 lg:grid-cols-12 lg:items-start">
        <aside className="order-1 min-w-0 lg:order-2 lg:col-span-4">
          <AdminRecommendationsCard
            state={recommendationsState}
            onStatTabRequest={onRecommendationStatTab}
          />
        </aside>

        <div className="order-2 min-w-0 space-y-6 lg:order-1 lg:col-span-8">
          {umamiData ? (
            <UmamiKeyMetrics
              data={umamiData}
              periodDays={periodDays}
              stemmePlusActive={stemmePlusActive}
            />
          ) : null}

          {platformState.status === 'loading' ? (
            <p className="text-sm text-muted-foreground" role="status">
              Laster plattformtall …
            </p>
          ) : null}
          {platformState.status === 'error' ? (
            <p className="text-sm text-destructive" role="alert">
              Kunne ikke laste plattformtall.
            </p>
          ) : null}
          {platformReady ? (
            <div className="min-w-0 space-y-6">
              <PlatformKeyMetrics
                data={platformState.data}
                periodDays={periodDays}
                onPeriodChange={onPeriodChange}
                loading={false}
                showPeriodPicker={false}
              />
              <div className="min-w-0 space-y-3">
                <h2 className="text-sm font-semibold text-foreground">Utvikling over tid</h2>
                {umamiData ? (
                  <HybridTimeSeriesChart
                    platformSeries={platformState.data.series}
                    umamiVisitSeries={umamiData.visitSeries}
                    umamiPageviewSeries={umamiData.pageviewSeries}
                    periodDays={platformState.data.periodDays}
                    stemmePlusActive={stemmePlusActive}
                  />
                ) : (
                  <PlatformTimeSeriesChart
                    series={platformState.data.series}
                    periodDays={platformState.data.periodDays}
                  />
                )}
              </div>
            </div>
          ) : null}

          {loadState.status === 'ready' &&
            loadState.data.ready &&
            loadState.data.user &&
            loadState.data.traffic ? (
            trafficCollectionEnabled ? (
              <OverviewCards user={loadState.data.user} traffic={loadState.data.traffic} />
            ) : (
              <div className="space-y-4">
                <AnalyticsCollectionDisabled />
                <OverviewCards user={loadState.data.user} traffic={loadState.data.traffic} />
              </div>
            )
          ) : null}
        </div>
      </div>
    </div>
  );
}

function StatTabPanel({
  tab,
  loadState,
  platformState,
  periodDays,
  onPeriodChange,
  downloading,
  onDownloadCsv,
  edgeState,
  umamiState,
  recommendationsState,
  stemmePlusActive,
  umamiShareUrl,
  umamiAdminUrl,
  analyticsEmbedTools,
  opsEmbedTools,
  analyticsEmbedTabId,
  opsEmbedTabId,
  activeVisitors,
  activeVisitorsLoading,
  onRecommendationStatTab,
}: {
  tab: StatTabId;
  loadState: LoadState;
  platformState: PlatformLoadState;
  periodDays: AdminStatsPeriodDays;
  onPeriodChange: (days: AdminStatsPeriodDays) => void;
  downloading: boolean;
  onDownloadCsv: () => void;
  edgeState:
    | { status: 'loading' }
    | { status: 'error' }
    | { status: 'ready'; data: AdminHttpErrorsOverview };
  umamiState: UmamiLoadState;
  recommendationsState: RecommendationsLoadState;
  stemmePlusActive: number | null;
  umamiShareUrl: string | null;
  umamiAdminUrl: string | null;
  analyticsEmbedTools: AdminAnalyticsEmbedToolConfig[];
  opsEmbedTools: AdminOpsToolConfig[];
  analyticsEmbedTabId: AdminAnalyticsEmbedToolId | null;
  opsEmbedTabId: AdminOpsToolId | null;
  activeVisitors: number | null;
  activeVisitorsLoading: boolean;
  onRecommendationStatTab: (tab: AdminStatistikkTabAction) => void;
}) {
  const trafficCollectionEnabled = isAnalyticsEnabled();

  if (tab === 'eksport') {
    return <ExportPanel downloading={downloading} onDownloadCsv={onDownloadCsv} />;
  }

  if (tab === 'verktoy') {
    return (
      <AdminStatistikkVerktoyPanel
        analyticsTools={analyticsEmbedTools}
        opsTools={opsEmbedTools}
        initialAnalyticsId={analyticsEmbedTabId}
        initialOpsId={opsEmbedTabId}
      />
    );
  }

  if (tab === 'umami') {
    return (
      <UmamiEmbedPanel shareUrl={umamiShareUrl} adminUrl={umamiAdminUrl} />
    );
  }

  if (tab === 'feil') {
    const appLoading = loadState.status === 'loading';
    const appError = loadState.status === 'error';
    const appReady =
      loadState.status === 'ready' && Boolean(loadState.data.ready && loadState.data.traffic);
    const appErrors =
      loadState.status === 'ready' && loadState.data.ready && loadState.data.traffic
        ? loadState.data.traffic.topAppErrors
        : [];
    return (
      <ErrorsPanel
        collectionEnabled={trafficCollectionEnabled}
        appLoading={appLoading}
        appError={appError}
        appReady={appReady}
        appErrors={appErrors}
        edge={edgeState.status === 'ready' ? edgeState.data : null}
        edgeLoading={edgeState.status === 'loading'}
        edgeError={edgeState.status === 'error'}
      />
    );
  }

  if (tab === 'oversikt') {
    return (
      <OversiktPanel
        platformState={platformState}
        periodDays={periodDays}
        onPeriodChange={onPeriodChange}
        loadState={loadState}
        umamiState={umamiState}
        recommendationsState={recommendationsState}
        stemmePlusActive={stemmePlusActive}
        activeVisitors={activeVisitors}
        activeVisitorsLoading={activeVisitorsLoading}
        onRecommendationStatTab={onRecommendationStatTab}
      />
    );
  }

  if (loadState.status === 'loading') {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Laster statistikk …
      </p>
    );
  }

  if (loadState.status === 'error') {
    return (
      <p className="text-sm text-destructive" role="alert">
        Kunne ikke laste statistikk.
      </p>
    );
  }

  const { data } = loadState;

  if (!data.ready) {
    return null;
  }

  switch (tab) {
    case 'trafikk': {
      if (!data.traffic) {
        return null;
      }
      const umamiData = umamiReadyData(umamiState);
      return (
        <div className="space-y-10">
          {umamiState.status === 'loading' ? (
            <p className="text-sm text-muted-foreground" role="status">
              Laster Umami-fordelinger …
            </p>
          ) : null}
          {umamiData ? <UmamiTrafficDistributions data={umamiData} /> : null}
          {umamiState.status === 'ready' && umamiState.data.status !== 'ready' ? (
            <p className="text-sm text-muted-foreground" role="status">
              Umami-fordelinger er ikke tilgjengelige akkurat nå.
            </p>
          ) : null}
          <hr className="border-border" />
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-foreground">Førsteparts trafikk</h2>
            <TrafficTable
              topPaths={data.traffic.topPaths}
              channels={data.traffic.channels}
              collectionEnabled={trafficCollectionEnabled}
            />
            <BlogPathsInline
              blogPaths={data.traffic.blogPaths}
              collectionEnabled={trafficCollectionEnabled}
            />
          </div>
        </div>
      );
    }
    case 'deling':
      return <ShareLinksTable links={data.links} />;
    default: {
      const unreachable: never = tab;
      return unreachable;
    }
  }
}

type EdgeLoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: AdminHttpErrorsOverview };

function normalizedUmamiAdminHref(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.href;
  } catch {
    return null;
  }
}

export default function AdminStatistikkClient({
  umamiAdminUrl = null,
  umamiShareUrl = null,
  analyticsEmbedTools = [],
  initialAnalyticsEmbedTabId = null,
  opsEmbedTools = [],
  initialOpsEmbedTabId = null,
  initialTabId = null,
}: {
  umamiAdminUrl?: string | null;
  umamiShareUrl?: string | null;
  analyticsEmbedTools?: AdminAnalyticsEmbedToolConfig[];
  initialAnalyticsEmbedTabId?: AdminAnalyticsEmbedToolId | null;
  opsEmbedTools?: AdminOpsToolConfig[];
  initialOpsEmbedTabId?: AdminOpsToolId | null;
  initialTabId?: string | null;
}) {
  const { count: activeVisitors, loading: activeVisitorsLoading } = useUmamiActiveVisitors();
  const umamiHref = normalizedUmamiAdminHref(umamiAdminUrl);
  const umamiShareHref = normalizedUmamiAdminHref(umamiShareUrl);
  const tablistId = useId();
  const [tab, setTab] = useState<StatTabId>(() => parseInitialStatTab(initialTabId));
  const [periodDays, setPeriodDays] = useState<AdminStatsPeriodDays>(30);
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  const [platformState, setPlatformState] = useState<PlatformLoadState>({ status: 'loading' });
  const [edgeState, setEdgeState] = useState<EdgeLoadState>({ status: 'loading' });
  const [umamiState, setUmamiState] = useState<UmamiLoadState>({ status: 'loading' });
  const [recommendationsState, setRecommendationsState] =
    useState<RecommendationsLoadState>({ status: 'loading' });
  const [downloading, setDownloading] = useState(false);
  const analyticsEmbedTabId = initialAnalyticsEmbedTabId;
  const opsEmbedTabId = initialOpsEmbedTabId;

  const loadUmami = useCallback(async (days: AdminStatsPeriodDays) => {
    setUmamiState({ status: 'loading' });
    try {
      const res = await fetch(`/api/admin/analytics/umami?days=${days}`, {
        credentials: 'same-origin',
      });
      if (!res.ok) {
        setUmamiState({ status: 'ready', data: { status: 'error' } });
        return;
      }
      const data = (await res.json()) as UmamiAdminStatsResult;
      setUmamiState({ status: 'ready', data });
    } catch {
      setUmamiState({ status: 'ready', data: { status: 'error' } });
    }
  }, []);

  const loadRecommendations = useCallback(async () => {
    setRecommendationsState({ status: 'loading' });
    try {
      const res = await fetch('/api/admin/analytics/recommendations', {
        credentials: 'same-origin',
      });
      if (!res.ok) {
        setRecommendationsState({ status: 'error' });
        return;
      }
      const data = (await res.json()) as AdminRecommendationsLoadResult;
      setRecommendationsState(data);
    } catch {
      setRecommendationsState({ status: 'error' });
    }
  }, []);

  const loadPlatform = useCallback(async (days: AdminStatsPeriodDays) => {
    setPlatformState({ status: 'loading' });
    try {
      const res = await fetch(`/api/admin/analytics/platform?days=${days}`, {
        credentials: 'same-origin',
      });
      if (!res.ok) {
        setPlatformState({ status: 'error' });
        return;
      }
      const data = (await res.json()) as AdminPlatformMetrics;
      setPlatformState({ status: 'ready', data });
    } catch {
      setPlatformState({ status: 'error' });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoadState({ status: 'loading' });
      try {
        const res = await fetch('/api/admin/analytics/overview', { credentials: 'same-origin' });
        if (!res.ok) {
          if (!cancelled) setLoadState({ status: 'error' });
          return;
        }
        const data = (await res.json()) as AdminAnalyticsOverview;
        if (!cancelled) setLoadState({ status: 'ready', data });
      } catch {
        if (!cancelled) setLoadState({ status: 'error' });
      }
    }

    async function loadEdge() {
      setEdgeState({ status: 'loading' });
      try {
        const res = await fetch('/api/admin/analytics/http-errors?days=30', {
          credentials: 'same-origin',
        });
        if (!res.ok) {
          if (!cancelled) setEdgeState({ status: 'error' });
          return;
        }
        const data = (await res.json()) as AdminHttpErrorsOverview;
        if (!cancelled) setEdgeState({ status: 'ready', data });
      } catch {
        if (!cancelled) setEdgeState({ status: 'error' });
      }
    }

    void load();
    void loadEdge();
    void loadRecommendations();

    return () => {
      cancelled = true;
    };
  }, [loadRecommendations]);

  useEffect(() => {
    void loadPlatform(periodDays);
    void loadUmami(periodDays);
  }, [loadPlatform, loadUmami, periodDays]);

  const stemmePlusActive =
    loadState.status === 'ready' && loadState.data.ready && loadState.data.user
      ? loadState.data.user.stemmePlus
      : null;

  const handleRecommendationStatTab = useCallback((actionTab: AdminStatistikkTabAction) => {
    setTab(actionTab);
  }, []);

  const downloadCsv = async () => {
    setDownloading(true);
    try {
      const res = await fetch('/api/admin/government-stats/export?format=csv&limit=200');
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `folkets-meninger-statistikk-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-w-0 max-w-full space-y-6 overflow-x-clip">
      <AdminN8nDriftStrip />
      <div>
        <p className="text-sm text-muted-foreground">
          Plattformtall fra databasen, besøk og deling. Rybbit, GlitchTip, Unlighthouse og drift
          finnes under fanen Verktøy. Myndighetseksport finnes under Eksport.
          {umamiHref ? (
            <>
              {' '}
              <a
                href={umamiHref}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  'font-medium text-brand underline-offset-4 hover:underline',
                  VURDER_FOCUS_RING,
                )}
              >
                Åpne detaljert trafikk i Umami
                <span aria-hidden="true"> ↗</span>
              </a>
            </>
          ) : null}
        </p>
      </div>

      <div
        className="-mx-1 flex gap-1 overflow-x-auto rounded-xl bg-muted/50 p-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden"
        role="tablist"
        aria-label="Statistikkfaner"
      >
        {STAT_TABS.map((item) => {
          const selected = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              id={`${tablistId}-${item.id}`}
              role="tab"
              aria-selected={selected}
              aria-controls={`${tablistId}-${item.id}-panel`}
              onClick={() => setTab(item.id)}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors sm:min-w-[6.5rem] sm:flex-1',
                VURDER_FOCUS_RING,
                selected
                  ? 'bg-card text-brand shadow-sm'
                  : 'text-muted-foreground hover:bg-card/60 hover:text-foreground',
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <section
        id={`${tablistId}-${tab}-panel`}
        role="tabpanel"
        aria-labelledby={`${tablistId}-${tab}`}
      >
        <StatTabPanel
          tab={tab}
          loadState={loadState}
          platformState={platformState}
          periodDays={periodDays}
          onPeriodChange={setPeriodDays}
          downloading={downloading}
          onDownloadCsv={downloadCsv}
          edgeState={edgeState}
          umamiState={umamiState}
          recommendationsState={recommendationsState}
          stemmePlusActive={stemmePlusActive}
          umamiShareUrl={umamiShareHref}
          umamiAdminUrl={umamiHref}
          analyticsEmbedTools={analyticsEmbedTools}
          opsEmbedTools={opsEmbedTools}
          analyticsEmbedTabId={analyticsEmbedTabId}
          opsEmbedTabId={opsEmbedTabId}
          activeVisitors={activeVisitors}
          activeVisitorsLoading={activeVisitorsLoading}
          onRecommendationStatTab={handleRecommendationStatTab}
        />
      </section>

      <AdminBackLink />
    </div>
  );
}