'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import type { AdminAnalyticsOverview } from '@/lib/admin/analytics/overview';
import type { AdminHttpErrorsOverview } from '@/lib/admin/analytics/http-errors';
import type { AdminPlatformMetrics } from '@/lib/admin/analytics/platform-metrics';
import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import type { AdminTrafficInsightsResult } from '@/lib/admin/analytics/traffic-insights.shared';
import type { AdminUnlighthouseSummaryResult } from '@/lib/admin/analytics/unlighthouse-summary.shared';
import {
  ADMIN_STATISTIKK_TABS,
  ADMIN_STATISTIKK_DRIFT_SECTION_ID,
  resolveAdminStatistikkTabId,
  statistikkShouldOpenDriftSection,
  type AdminStatistikkTabId,
} from '@/lib/admin/analytics/statistikk-tabs';
import type {
  AdminAnalyticsEmbedToolConfig,
  AdminAnalyticsEmbedToolId,
} from '@/lib/admin/analytics/admin-analytics-embed-tools';
import type { AdminOpsToolConfig, AdminOpsToolId } from '@/lib/admin/ops-tools/admin-ops-tools-config';
import { AdminStatistikkPeriodToolbar } from '@/components/admin/analytics/admin-statistikk-period-toolbar';
import { AdminStatistikkTrafikkInnholdPanel } from '@/components/admin/analytics/admin-statistikk-trafikk-innhold-panel';
import { AdminStatistikkEngasjementPanel } from '@/components/admin/analytics/admin-statistikk-engasjement-panel';
import { AdminStatistikkYtelseSeoPanel } from '@/components/admin/analytics/admin-statistikk-ytelse-seo-panel';
import { AdminStatistikkDriftSection } from '@/components/admin/analytics/admin-statistikk-drift-section';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import { AdminBackLink } from '@/admin-components/admin-app-shell';
import { useUmamiActiveVisitors } from '@/components/admin/analytics/use-umami-active-visitors';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { PUBLIC_STATS_DISCLAIMER } from '@/lib/government-stats/snapshot';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: AdminAnalyticsOverview };

type PlatformLoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: AdminPlatformMetrics };

type EdgeLoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: AdminHttpErrorsOverview };

type TrafficInsightsLoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: AdminTrafficInsightsResult };

type UnlighthouseLoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: AdminUnlighthouseSummaryResult };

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
          <Download className="h-4 w-4" />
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
  analyticsEmbedTools = [],
  initialAnalyticsEmbedTabId = null,
  opsEmbedTools = [],
  initialOpsEmbedTabId = null,
  initialTabId = null,
  initialLegacyFane = null,
  initialVerktoy = null,
  openDriftOnLoad = false,
}: {
  umamiAdminUrl?: string | null;
  analyticsEmbedTools?: AdminAnalyticsEmbedToolConfig[];
  initialAnalyticsEmbedTabId?: AdminAnalyticsEmbedToolId | null;
  opsEmbedTools?: AdminOpsToolConfig[];
  initialOpsEmbedTabId?: AdminOpsToolId | null;
  initialTabId?: string | null;
  initialLegacyFane?: string | null;
  initialVerktoy?: string | null;
  openDriftOnLoad?: boolean;
}) {
  const { count: activeVisitors, loading: activeVisitorsLoading } = useUmamiActiveVisitors();
  const umamiHref = normalizedUmamiAdminHref(umamiAdminUrl);
  const tablistId = useId();
  const driftScrolled = useRef(false);

  const [tab, setTab] = useState<AdminStatistikkTabId>(() =>
    resolveAdminStatistikkTabId(initialTabId ?? initialLegacyFane),
  );
  const [periodDays, setPeriodDays] = useState<AdminStatsPeriodDays>(30);
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  const [platformState, setPlatformState] = useState<PlatformLoadState>({ status: 'loading' });
  const [edgeState, setEdgeState] = useState<EdgeLoadState>({ status: 'loading' });
  const [insightsState, setInsightsState] = useState<TrafficInsightsLoadState>({ status: 'loading' });
  const [unlighthouseState, setUnlighthouseState] = useState<UnlighthouseLoadState>({
    status: 'loading',
  });
  const [downloading, setDownloading] = useState(false);

  const loadUnlighthouse = useCallback(async () => {
    setUnlighthouseState({ status: 'loading' });
    try {
      const res = await fetch('/api/admin/analytics/unlighthouse', { credentials: 'same-origin' });
      if (!res.ok) {
        setUnlighthouseState({ status: 'error' });
        return;
      }
      const data = (await res.json()) as AdminUnlighthouseSummaryResult;
      setUnlighthouseState({ status: 'ready', data });
    } catch {
      setUnlighthouseState({ status: 'error' });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoadState({ status: 'loading' });
    void (async () => {
      try {
        const res = await fetch(`/api/admin/analytics/overview?days=${periodDays}`, {
          credentials: 'same-origin',
          signal: controller.signal,
        });
        if (!res.ok) {
          if (!controller.signal.aborted) {
            setLoadState({ status: 'error' });
          }
          return;
        }
        const data = (await res.json()) as AdminAnalyticsOverview;
        if (!controller.signal.aborted) {
          setLoadState({ status: 'ready', data });
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setLoadState({ status: 'error' });
      }
    })();
    return () => controller.abort();
  }, [periodDays]);

  useEffect(() => {
    void loadUnlighthouse();
  }, [loadUnlighthouse]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    setPlatformState({ status: 'loading' });
    setInsightsState({ status: 'loading' });
    setEdgeState({ status: 'loading' });

    const isAbortError = (err: unknown) =>
      err instanceof DOMException && err.name === 'AbortError';

    const loadPlatformForPeriod = async () => {
      try {
        const res = await fetch(`/api/admin/analytics/platform?days=${periodDays}`, {
          credentials: 'same-origin',
          signal,
        });
        if (signal.aborted) return;
        if (!res.ok) {
          setPlatformState({ status: 'error' });
          return;
        }
        const data = (await res.json()) as AdminPlatformMetrics;
        if (!signal.aborted) {
          setPlatformState({ status: 'ready', data });
        }
      } catch (err) {
        if (signal.aborted || isAbortError(err)) return;
        setPlatformState({ status: 'error' });
      }
    };

    const loadInsightsForPeriod = async () => {
      try {
        const res = await fetch(`/api/admin/analytics/traffic-insights?days=${periodDays}`, {
          credentials: 'same-origin',
          signal,
        });
        if (signal.aborted) return;
        if (!res.ok) {
          setInsightsState({ status: 'error' });
          return;
        }
        const data = (await res.json()) as AdminTrafficInsightsResult;
        if (!signal.aborted) {
          setInsightsState({ status: 'ready', data });
        }
      } catch (err) {
        if (signal.aborted || isAbortError(err)) return;
        setInsightsState({ status: 'error' });
      }
    };

    const loadEdgeForPeriod = async () => {
      try {
        const res = await fetch(`/api/admin/analytics/http-errors?days=${periodDays}`, {
          credentials: 'same-origin',
          signal,
        });
        if (signal.aborted) return;
        if (!res.ok) {
          setEdgeState({ status: 'error' });
          return;
        }
        const data = (await res.json()) as AdminHttpErrorsOverview;
        if (!signal.aborted) {
          setEdgeState({ status: 'ready', data });
        }
      } catch (err) {
        if (signal.aborted || isAbortError(err)) return;
        setEdgeState({ status: 'error' });
      }
    };

    void Promise.all([
      loadPlatformForPeriod(),
      loadInsightsForPeriod(),
      loadEdgeForPeriod(),
    ]);

    return () => controller.abort();
  }, [periodDays]);

  useEffect(() => {
    const shouldOpen =
      openDriftOnLoad ||
      statistikkShouldOpenDriftSection(initialLegacyFane, initialVerktoy);
    if (!shouldOpen || driftScrolled.current) return;
    driftScrolled.current = true;
    const el = document.getElementById(ADMIN_STATISTIKK_DRIFT_SECTION_ID);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [initialLegacyFane, initialVerktoy, openDriftOnLoad]);

  const periodLoading =
    loadState.status === 'loading' ||
    platformState.status === 'loading' ||
    insightsState.status === 'loading' ||
    edgeState.status === 'loading';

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
      <p className="text-sm text-muted-foreground">
        Fire faner med native tall fra Rybbit (primær), Umami (sammenligning), plattform og
        Unlighthouse. Periodefilteret styrer førsteparts telling, oversiktskort og delingslenker;
        Shlink viser livstidstal. Driftslenker ligger i seksjonen nederst inntil «Drift og helse» er
        på plass.
      </p>

      <AdminStatistikkPeriodToolbar
        periodDays={periodDays}
        onPeriodChange={setPeriodDays}
        periodLoading={periodLoading}
        activeVisitors={activeVisitors}
        activeVisitorsLoading={activeVisitorsLoading}
      />

      <div
        className="grid grid-cols-2 gap-1 rounded-xl bg-muted/50 p-1 sm:flex sm:flex-wrap"
        role="tablist"
        aria-label="Statistikkfaner"
      >
        {ADMIN_STATISTIKK_TABS.map((item) => {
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
                'inline-flex min-h-11 items-center justify-center rounded-lg px-2 py-2.5 text-xs font-medium leading-tight transition-colors sm:min-w-[6.5rem] sm:flex-1 sm:px-3 sm:text-sm',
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
        {tab === 'trafikk-innhold' ? (
          <AdminStatistikkTrafikkInnholdPanel
            periodDays={periodDays}
            loadState={loadState}
            platformState={platformState}
            insightsState={insightsState}
            umamiAdminUrl={umamiHref}
          />
        ) : null}
        {tab === 'engasjement' ? (
          <AdminStatistikkEngasjementPanel
            periodDays={periodDays}
            loadState={loadState}
            platformState={platformState}
          />
        ) : null}
        {tab === 'ytelse-seo' ? (
          <AdminStatistikkYtelseSeoPanel
            periodDays={periodDays}
            loadState={loadState}
            edgeState={edgeState}
            unlighthouseState={unlighthouseState}
          />
        ) : null}
        {tab === 'eksport' ? (
          <ExportPanel downloading={downloading} onDownloadCsv={downloadCsv} />
        ) : null}
      </section>

      <AdminStatistikkDriftSection
        analyticsEmbedTools={analyticsEmbedTools}
        opsEmbedTools={opsEmbedTools}
        initialAnalyticsEmbedTabId={initialAnalyticsEmbedTabId}
        initialOpsEmbedTabId={initialOpsEmbedTabId}
        defaultOpen={
          openDriftOnLoad ||
          statistikkShouldOpenDriftSection(initialLegacyFane, initialVerktoy)
        }
      />

      <AdminBackLink />
    </div>
  );
}