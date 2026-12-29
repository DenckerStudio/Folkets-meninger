'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { AdminBackLink } from '@/admin-components/admin-app-shell';
import { ResearchWebhookNotice } from '@/components/admin/research-webhook-notice';
import { EmptyState } from '@/components/dashboard/empty-state';
import {
  OPPFANGET_DISPLAY_STATUS_LABELS,
  OPPFANGET_DISPLAY_TYPE_LABELS,
  OPPFANGET_FILTER_STATUS_LABEL_NOT_ACTION,
} from '@/lib/admin/oppfanget/mapping';
import {
  OPPFANGET_FILTER_CLUSTER_STATUS_NOT_ACTION,
  type OppfangetFilterInput,
  type OppfangetStatusFilter,
} from '@/lib/admin/oppfanget/filters';
import { buildOppfangetAdminPath, buildOppfangetListQueryString } from '@/lib/admin/oppfanget/query';
import type {
  OppfangetDisplayStatus,
  OppfangetDisplayType,
  OppfangetListResponse,
} from '@/lib/admin/oppfanget/types';
import type { ResearchBriefsByKind } from '@/lib/admin/research/service';
import type { ResearchTopicSnapshot } from '@/lib/admin/research/topic-types';
import {
  isOppfangetListResponse,
  normalizeOppfangetCounts,
  OPPFANGET_FILTER_EMPTY_DESCRIPTION,
  OPPFANGET_FILTER_EMPTY_TITLE,
  OPPFANGET_PIPELINE_EMPTY_DESCRIPTION,
  OPPFANGET_PIPELINE_EMPTY_TITLE,
  shouldShowOppfangetFilterEmpty,
  shouldShowOppfangetPipelineEmpty,
  shouldShowOppfangetRedditTypeEmpty,
  OPPFANGET_REDDIT_EMPTY_DESCRIPTION,
  OPPFANGET_REDDIT_EMPTY_TITLE,
} from '@/lib/admin/oppfanget/view-state';
import {
  OppfangetDesktopTable,
  OppfangetMobileCards,
} from '@/components/admin/oppfanget-row-views';
import { OppfangetInteresseSignalerPanel } from '@/components/admin/oppfanget-interesse-signaler-panel';
import { ResearchAnimatedGroup } from '@/components/admin/motion/animated-group';
import {
  ResearchInsightStatCards,
  type ResearchInsightCard,
} from '@/components/admin/motion/insight-stat-cards';
import { ResearchNumberTicker } from '@/components/admin/motion/number-ticker';
import { ResearchSearchField } from '@/components/admin/motion/research-search-field';
import { ResearchStackedEmptyState } from '@/components/admin/motion/stacked-empty-state';
import { cn } from '@/lib/utils';

const TYPE_OPTIONS: { value: '' | OppfangetDisplayType; label: string }[] = [
  { value: '', label: 'Alle typer' },
  { value: 'melding', label: OPPFANGET_DISPLAY_TYPE_LABELS.melding },
];

/** Skjul type-filter når bare én konkret type finnes (behold logikk for flere typer senere). */
const SHOW_OPPFANGET_TYPE_FILTER = TYPE_OPTIONS.filter((opt) => opt.value !== '').length > 1;

const STATUS_OPTIONS: { value: OppfangetStatusFilter; label: string }[] = [
  { value: '', label: 'Alle statuser' },
  { value: 'oppfanget', label: OPPFANGET_DISPLAY_STATUS_LABELS.oppfanget },
  { value: 'under_terskel', label: OPPFANGET_DISPLAY_STATUS_LABELS.under_terskel },
  { value: 'utkast_laget', label: OPPFANGET_DISPLAY_STATUS_LABELS.utkast_laget },
  { value: 'publisert', label: OPPFANGET_DISPLAY_STATUS_LABELS.publisert },
  { value: 'avvist', label: OPPFANGET_DISPLAY_STATUS_LABELS.avvist },
  {
    value: OPPFANGET_FILTER_CLUSTER_STATUS_NOT_ACTION,
    label: OPPFANGET_FILTER_STATUS_LABEL_NOT_ACTION,
  },
];

function OppfangetStatusInsights({
  counts,
  filteredTotal,
}: {
  counts: OppfangetListResponse['counts'];
  filteredTotal: number;
}) {
  const safeCounts = normalizeOppfangetCounts(counts);
  const cards: ResearchInsightCard[] = (Object.keys(safeCounts) as OppfangetDisplayStatus[]).map(
    (key) => ({
      id: key,
      label: OPPFANGET_DISPLAY_STATUS_LABELS[key],
      value: <ResearchNumberTicker value={safeCounts[key]} className="text-lg font-semibold" />,
    }),
  );
  cards.push({
    id: 'totalt',
    label: 'Totalt i listen',
    value: <ResearchNumberTicker value={filteredTotal} className="text-lg font-semibold" />,
  });
  return <ResearchInsightStatCards insights={cards} variant="grid" className="max-w-none" />;
}

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export default function AdminOppfangetClient({
  initialData = null,
  initialFilters,
  devPreview,
  adminUserId,
  initialResearchBriefsByCluster = {},
  initialResearchTopicsByCluster = {},
  initialResearchTopicsByRedditId = {},
  researchWebhooksConfigured = true,
  missingResearchWebhookEnvKeys = [],
  spikeBadgeActive = false,
  interesseApiPath,
  interesseDefaultExpanded = false,
  interesseCollapsible = true,
  embeddedInE2eHub = false,
}: {
  initialData?: OppfangetListResponse | null;
  initialFilters?: OppfangetFilterInput;
  /** Dev-only `preview` query (`mock` | `empty`). */
  devPreview?: string;
  adminUserId?: string;
  initialResearchBriefsByCluster?: Record<string, ResearchBriefsByKind>;
  initialResearchTopicsByCluster?: Record<string, ResearchTopicSnapshot>;
  initialResearchTopicsByRedditId?: Record<string, ResearchTopicSnapshot>;
  researchWebhooksConfigured?: boolean;
  missingResearchWebhookEnvKeys?: string[];
  spikeBadgeActive?: boolean;
  interesseApiPath?: string;
  interesseDefaultExpanded?: boolean;
  interesseCollapsible?: boolean;
  /** E2E-hub: ikke synk URL til /dashboard/admin/… eller hent API uten auth. */
  embeddedInE2eHub?: boolean;
}) {
  const router = useRouter();
  const [data, setData] = useState<OppfangetListResponse | null>(initialData);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();
  const hydratedQueryRef = useRef<string | null>(initialData ? '__hydrated__' : null);

  const [type, setType] = useState<'' | OppfangetDisplayType>(initialFilters?.type || '');
  const [status, setStatus] = useState<OppfangetStatusFilter>(initialFilters?.status || '');
  const [source, setSource] = useState(initialFilters?.source || '');
  const [dateFrom, setDateFrom] = useState(initialFilters?.dateFrom || '');
  const [dateTo, setDateTo] = useState(initialFilters?.dateTo || '');
  const [q, setQ] = useState(initialFilters?.q || '');
  const debouncedQ = useDebouncedValue(q, 300);
  const urlSyncReadyRef = useRef(false);

  const mockMode = Boolean(data?.previewMock ?? initialData?.previewMock);

  const filters = useMemo<OppfangetFilterInput>(
    () => ({
      type,
      status,
      source: source.trim(),
      dateFrom,
      dateTo,
      q: q.trim(),
    }),
    [type, status, source, dateFrom, dateTo, q],
  );

  const previewParam = useMemo(() => {
    if (mockMode || devPreview === 'mock') return 'mock';
    if (devPreview === 'empty') return 'empty';
    return null;
  }, [mockMode, devPreview]);

  const queryString = useMemo(
    () => buildOppfangetListQueryString(filters, previewParam),
    [filters, previewParam],
  );

  const urlFilters = useMemo<OppfangetFilterInput>(
    () => ({
      type,
      status,
      source: source.trim(),
      dateFrom,
      dateTo,
      q: debouncedQ.trim(),
    }),
    [type, status, source, dateFrom, dateTo, debouncedQ],
  );

  const clearFilters = useCallback(() => {
    setType('');
    setStatus('');
    setSource('');
    setDateFrom('');
    setDateTo('');
    setQ('');
    const clearedPath = buildOppfangetAdminPath({}, previewParam);
    hydratedQueryRef.current = buildOppfangetListQueryString({}, previewParam);
    if (!embeddedInE2eHub) {
      router.replace(clearedPath, { scroll: false });
    }
  }, [embeddedInE2eHub, previewParam, router]);

  useEffect(() => {
    if (embeddedInE2eHub) return;
    const path = buildOppfangetAdminPath(urlFilters, previewParam);
    if (!urlSyncReadyRef.current) {
      urlSyncReadyRef.current = true;
      if (typeof window !== 'undefined') {
        const current =
          window.location.pathname +
          (window.location.search ? window.location.search : '');
        if (path === current) return;
      }
    }
    router.replace(path, { scroll: false });
  }, [embeddedInE2eHub, urlFilters, previewParam, router]);

  const load = useCallback(() => {
    if (embeddedInE2eHub) return;
    startTransition(async () => {
      setError('');
      try {
        const res = await fetch(`/api/admin/oppfanget${queryString ? `?${queryString}` : ''}`);
        if (res.status === 401 || res.status === 403) {
          setError('Ingen tilgang');
          return;
        }
        if (!res.ok) {
          setError('Kunne ikke laste research-liste');
          return;
        }
        const json: unknown = await res.json();
        if (!isOppfangetListResponse(json)) {
          setError('Kunne ikke laste research-liste');
          return;
        }
        setData({
          ...json,
          counts: normalizeOppfangetCounts(json.counts),
        });
      } catch {
        setError('Kunne ikke laste Research-listen');
      }
    });
  }, [embeddedInE2eHub, queryString]);

  useEffect(() => {
    if (embeddedInE2eHub) return;
    if (hydratedQueryRef.current === '__hydrated__') {
      hydratedQueryRef.current = queryString;
      return;
    }
    if (hydratedQueryRef.current === queryString) {
      return;
    }
    hydratedQueryRef.current = queryString;
    load();
  }, [embeddedInE2eHub, load, queryString]);

  useEffect(() => {
    setData(initialData);
  }, [initialData]);

  const rows = data?.rows ?? [];
  const showError = Boolean(error) && rows.length === 0 && !pending;
  const tableMissing = Boolean(data?.tableMissing);

  if (tableMissing && data) {
    return (
      <div className="space-y-6" lang="nb-NO">
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-foreground">
          <p className="font-medium">Database ikke klar</p>
          <p className="mt-1 text-muted-foreground">{data.tableMissingMessage}</p>
        </div>
        <AdminBackLink />
      </div>
    );
  }

  return (
    <div className="space-y-6" lang="nb-NO" data-testid="research-oppfanget-root">
      {!mockMode ? (
        <ResearchWebhookNotice
          configured={researchWebhooksConfigured}
          missingEnvKeys={missingResearchWebhookEnvKeys}
        />
      ) : null}

      <OppfangetInteresseSignalerPanel
        apiPath={interesseApiPath}
        collapsible={interesseCollapsible}
        defaultExpanded={interesseDefaultExpanded}
      />

      {data ? <OppfangetStatusInsights counts={data.counts} filteredTotal={rows.length} /> : null}

      <div
        className={cn(
          'grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2',
          SHOW_OPPFANGET_TYPE_FILTER ? 'lg:grid-cols-3 xl:grid-cols-6' : 'lg:grid-cols-5',
        )}
      >
        {SHOW_OPPFANGET_TYPE_FILTER ? (
          <label className="space-y-1 text-sm">
            <span className="text-muted-foreground">Type</span>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as '' | OppfangetDisplayType)}
              className="min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              {TYPE_OPTIONS.map((opt) => (
                <option key={opt.label} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="space-y-1 text-sm">
          <span className="text-muted-foreground">Status</span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as OppfangetStatusFilter)}
            className="min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.label} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="text-muted-foreground">Kilde (utgiver)</span>
          <input
            type="search"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="f.eks. nrk.no"
            className="min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="text-muted-foreground">Fra dato</span>
          <input
            type="date"
            lang="nb-NO"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="text-muted-foreground">Til dato</span>
          <input
            type="date"
            lang="nb-NO"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
        </label>
        <div className="sm:col-span-2 lg:col-span-1">
          <ResearchSearchField
            label="Søk"
            value={q}
            onChange={setQ}
            placeholder="Tittel eller kildetittel"
          />
        </div>
      </div>

      {showError ? (
        <p className="text-sm text-destructive" role="alert">{error}</p>
      ) : null}

      {pending && !data ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Laster…
        </p>
      ) : null}

      {shouldShowOppfangetRedditTypeEmpty(data, filters, pending) ? (
        <EmptyState
          title={OPPFANGET_REDDIT_EMPTY_TITLE}
          description={OPPFANGET_REDDIT_EMPTY_DESCRIPTION}
        />
      ) : null}

      {shouldShowOppfangetFilterEmpty(data, filters, pending) &&
      !shouldShowOppfangetRedditTypeEmpty(data, filters, pending) ? (
        <EmptyState
          title={OPPFANGET_FILTER_EMPTY_TITLE}
          description={OPPFANGET_FILTER_EMPTY_DESCRIPTION}
          action={
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex min-h-11 items-center rounded-lg border border-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted/50"
            >
              Nullstill filtre
            </button>
          }
        />
      ) : null}

      {shouldShowOppfangetPipelineEmpty(data, filters, pending) ? (
        <ResearchStackedEmptyState
          title={OPPFANGET_PIPELINE_EMPTY_TITLE}
          description={OPPFANGET_PIPELINE_EMPTY_DESCRIPTION}
          actions={null}
        />
      ) : null}

      {rows.length > 0 ? (
        <ResearchAnimatedGroup preset="fade" className="space-y-6">
          <div className="space-y-3 md:hidden">
            <OppfangetMobileCards
              rows={rows}
              adminUserId={adminUserId}
              researchBriefsByCluster={initialResearchBriefsByCluster}
              researchTopicsByCluster={initialResearchTopicsByCluster}
              researchTopicsByRedditId={initialResearchTopicsByRedditId}
              devPreview={devPreview}
            />
          </div>
          <OppfangetDesktopTable
            rows={rows}
            adminUserId={adminUserId}
            researchBriefsByCluster={initialResearchBriefsByCluster}
            researchTopicsByCluster={initialResearchTopicsByCluster}
            researchTopicsByRedditId={initialResearchTopicsByRedditId}
            devPreview={devPreview}
          />
        </ResearchAnimatedGroup>
      ) : null}

      <AdminBackLink />
    </div>
  );
}
