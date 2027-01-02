'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ChevronDown, Database, ExternalLink, Loader2, RefreshCw } from 'lucide-react';
import AdminEmbeddingsClient from '../embeddings/admin-embeddings-client';
import AdminKilderClient from '../kilder/admin-kilder-client';
import { AdminBackLink } from '@/admin-components/admin-app-shell';
import {
  AdminResponsiveDataTable,
  type AdminResponsiveColumn,
} from '@/components/admin/responsive-data-table';
import { AnimatedTabs } from '@/components/ui/animated-tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AdminPhase3HubLinks } from '@/components/admin/admin-phase3-hub-links';
import { PageHeader } from '@/components/page-header';
import type { AdminEmbeddingCoverage } from '@/lib/admin/embeddings/coverage';
import {
  ADMIN_DATAKILDER_INDEKS_TABS,
  datakilderIndeksHref,
  type AdminDatakilderIndeksTabId,
} from '@/lib/admin/datakilder-indeks/navigation';
import type { AdminKildeOverview } from '@/lib/admin/kilder/overview';
import type {
  DatakilderIndeksEmbedQueuePayload,
  DatakilderIndeksIngestionPayload,
  DatakilderIndeksMeilisearchPayload,
  IngestionServiceRow,
  MeilisearchIndexOverviewRow,
} from '@/lib/admin/datakilder-indeks/types';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { formatMediumDateTime } from '@/lib/format/date';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { DatakilderStatusWorkspace } from './datakilder-status-workspace';
import { measuredCount, summarizeEmbedQueue, summarizeMeilisearch, type DatakilderRead } from '@/lib/admin/datakilder-indeks/status-summary';

type AsyncLoad<T> = DatakilderRead<T>;

type SearchHit = { id: string | null; title: string; excerpt: string };
type SearchLoad = { status: 'idle' } | AsyncLoad<{ hits: SearchHit[]; processingTimeMs: number | null }>;

function formatNbDate(iso: string | null): string {
  if (!iso) return '—';
  const formatted = formatMediumDateTime(iso);
  return formatted || '—';
}

function formatInt(n: number): string {
  return n.toLocaleString('nb-NO');
}

function serviceStatusLabel(row: IngestionServiceRow): string {
  switch (row.status) {
    case 'healthy':
      return 'Oppe';
    case 'degraded':
      return 'Avvik';
    case 'down':
      return 'Nede';
    case 'not_configured':
      return 'Ikke konfigurert';
    default: {
      const _exhaustive: never = row.status;
      return _exhaustive;
    }
  }
}

function serviceStatusClass(status: IngestionServiceRow['status']): string {
  switch (status) {
    case 'healthy':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'degraded':
      return 'text-amber-700 dark:text-amber-400';
    case 'down':
      return 'text-destructive';
    case 'not_configured':
      return 'text-muted-foreground';
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}

function IngestionHealthSection({
  load,
}: {
  load: AsyncLoad<DatakilderIndeksIngestionPayload>;
}) {
  if (load.status === 'loading') {
    return (
      <section
        data-testid="admin-datakilder-ingestion"
        className="rounded-xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground"
      >
        Laster innhentingstjenester…
      </section>
    );
  }

  if (load.status === 'error') {
    return (
      <section
        data-testid="admin-datakilder-ingestion"
        className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-foreground"
      >
        {load.message}
      </section>
    );
  }

  const data = load.data;

  return (
    <section
      data-testid="admin-datakilder-ingestion"
      className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6"
    >
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-foreground">Innhentingstjenester</h2>
        <p className="text-sm text-muted-foreground">
          Helsesjekk mot changedetection, Crawl4AI, SearXNG og Docling. Én nede tjeneste stopper ikke
          resten av siden.
        </p>
      </div>

      {data.warnings.length > 0 ? (
        <IngestionWarningList warnings={data.warnings} />
      ) : null}

      <AdminResponsiveDataTable
        data-testid="admin-datakilder-ingestion-services"
        rows={data.services}
        getRowKey={(row) => row.id}
        columns={[
          {
            id: 'label',
            header: 'Tjeneste',
            mobileLabel: 'Tjeneste',
            cell: (row) => (
              <span className="font-medium text-foreground">{row.label}</span>
            ),
          },
          {
            id: 'status',
            header: 'Status',
            mobileLabel: 'Status',
            cell: (row) => (
              <span
                className={cn('font-medium', serviceStatusClass(row.status))}
                data-testid={`admin-datakilder-ingestion-${row.id}`}
              >
                {serviceStatusLabel(row)}
              </span>
            ),
          },
          {
            id: 'detail',
            header: 'Detalj',
            mobileLabel: 'Detalj',
            cell: (row) => (
              <span className="text-sm text-muted-foreground">
                {row.message ??
                  (row.latencyMs !== null ? `${row.latencyMs} ms` : '—')}
              </span>
            ),
          },
          {
            id: 'link',
            header: '',
            mobileLabel: 'Admin',
            headerClassName: 'w-24',
            className: 'text-right',
            cell: (row) =>
              row.adminUrl ? (
                <a
                  href={row.adminUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    'inline-flex min-h-11 items-center gap-1 text-sm text-brand underline-offset-4 hover:underline',
                    VURDER_FOCUS_RING,
                  )}
                >
                  Åpne
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                </a>
              ) : (
                <span className="text-muted-foreground">—</span>
              ),
          },
        ]}
      />

      {data.changedetectionWatches.length > 0 ? (
        <DatakilderSubsection title="Overvåkede kilder (changedetection)">
          <AdminResponsiveDataTable
            data-testid="admin-datakilder-changedetection-watches"
            rows={data.changedetectionWatches}
            getRowKey={(row) => row.uuid}
            columns={[
              {
                id: 'title',
                header: 'Tittel',
                mobileLabel: 'Tittel',
                cell: (row) => (
                  <div className="space-y-0.5">
                    <p className="font-medium text-foreground">{row.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{row.url}</p>
                  </div>
                ),
              },
              {
                id: 'lastChecked',
                header: 'Sist sjekket',
                mobileLabel: 'Sist sjekket',
                cell: (row) => formatNbDate(row.lastChecked),
              },
            ]}
          />
        </DatakilderSubsection>
      ) : null}

      {data.crawlErrorsStatus === 'error' ? (
        <p
          className="text-sm text-destructive"
          data-testid="admin-datakilder-crawl-errors-error"
          role="status"
        >
          {data.crawlErrorsMessage ?? 'Kunne ikke laste nylige innhentingsfeil.'}
        </p>
      ) : null}

      {data.crawlErrorsStatus === 'ready' && data.recentCrawlErrors.length > 0 ? (
        <DatakilderSubsection title="Nylige innhentingsfeil">
          <AdminResponsiveDataTable
            data-testid="admin-datakilder-crawl-errors"
            rows={data.recentCrawlErrors}
            getRowKey={(row) => `${row.kind}:${row.id}`}
            columns={[
              {
                id: 'title',
                header: 'Dokument',
                mobileLabel: 'Dokument',
                cell: (row) => row.title,
              },
              {
                id: 'error',
                header: 'Feil',
                mobileLabel: 'Feil',
                cell: (row) => row.errorMessage ?? row.status,
              },
              {
                id: 'updated',
                header: 'Oppdatert',
                mobileLabel: 'Oppdatert',
                cell: (row) => formatNbDate(row.updatedAt),
              },
            ]}
          />
        </DatakilderSubsection>
      ) : null}
    </section>
  );
}

function IngestionWarningList({ warnings }: { warnings: string[] }) {
  return (
    <ul
      role="alert"
      data-testid="admin-datakilder-ingestion-warnings"
      className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-foreground"
    >
      {warnings.map((warning) => (
        <li key={warning} className="flex gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
          <span>{warning}</span>
        </li>
      ))}
    </ul>
  );
}

function DatakilderSubsection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {children}
    </div>
  );
}

function MeilisearchPanel({
  apiBasePath,
  load,
  onReload,
}: {
  apiBasePath: string;
  load: AsyncLoad<DatakilderIndeksMeilisearchPayload>;
  onReload: () => void;
}) {
  const [query, setQuery] = useState('statsbudsjett');
  const [searchState, setSearchState] = useState<SearchLoad>({ status: 'idle' });
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [searchBusy, setSearchBusy] = useState(false);

  const runSearch = useCallback(async () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setSearchBusy(true);
    setSearchState({ status: 'loading' });
    try {
      const res = await fetch(`${apiBasePath}/meilisearch/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: trimmed, limit: 8 }),
      });
      if (!res.ok) {
        setSearchState({ status: 'error', message: 'Test-søk feilet.' });
        return;
      }
      const json = (await res.json()) as {
        hits?: SearchHit[];
        processingTimeMs?: number | null;
      };
      setSearchState({
        status: 'ready',
        data: {
          hits: json.hits ?? [],
          processingTimeMs: json.processingTimeMs ?? null,
        },
      });
    } catch {
      setSearchState({ status: 'error', message: 'Test-søk feilet.' });
    } finally {
      setSearchBusy(false);
    }
  }, [apiBasePath, query]);

  const runSync = async () => {
    const confirmed = window.confirm(
      'Oppdatere tverrsøksindeksen på nytt? Dette legger inn eller oppdaterer dokumenter via den trygge synk-mekanismen. Ingen data slettes.',
    );
    if (!confirmed) return;
    setSyncBusy(true);
    setSyncMessage(null);
    try {
      const res = await fetch(`${apiBasePath}/meilisearch/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      const json = (await res.json()) as { ok?: boolean; error?: string; documents?: number };
      if (!res.ok || !json.ok) {
        setSyncMessage('Oppdatering feilet. Prøv igjen senere.');
        return;
      }
      const documents = measuredCount(json.documents);
      setSyncMessage(documents === null
        ? 'Oppdatering fullført. Antall dokumenter er ikke oppgitt.'
        : `Oppdatering fullført. ${formatInt(documents)} dokumenter ble lagt inn i tverrsøk.`);
      onReload();
    } catch {
      setSyncMessage('Oppdatering feilet. Prøv igjen senere.');
    } finally {
      setSyncBusy(false);
    }
  };

  if (load.status === 'loading') {
    return (
      <section data-testid="admin-datakilder-meilisearch" className="text-sm text-muted-foreground">
        Laster tverrsøk…
      </section>
    );
  }

  if (load.status === 'error') {
    return (
      <section data-testid="admin-datakilder-meilisearch" className="text-sm text-destructive">
        {load.message}
      </section>
    );
  }

  const data = load.data;
  if (data.status === 'not_configured') {
    return (
      <section
        data-testid="admin-datakilder-meilisearch"
        className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-foreground"
      >
        {data.message}
      </section>
    );
  }

  if (data.status === 'error') {
    return (
      <section data-testid="admin-datakilder-meilisearch" className="text-sm text-destructive">
        {data.message}
      </section>
    );
  }

  return (
    <section data-testid="admin-datakilder-meilisearch" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Nyeste målte indeksoppdatering: {formatNbDate(summarizeMeilisearch(load)?.lastSyncAt ?? null)}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={syncBusy}
            onClick={() => void runSync()}
          >
            {syncBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            Oppdater tverrsøksindeks
          </Button>
          <Button type="button" variant="ghost" className="min-h-11" onClick={onReload}>
            <RefreshCw className="mr-2 h-4 w-4" aria-hidden />
            Oppdater tall
          </Button>
        </div>
      </div>
      {syncMessage ? (
        <p role="status" className="text-sm text-muted-foreground">
          {syncMessage}
        </p>
      ) : null}

      <AdminResponsiveDataTable
        data-testid="admin-datakilder-meilisearch-indexes"
        rows={data.indexes}
        getRowKey={(row) => row.indexUid}
        columns={meilisearchColumns}
      />

      <DatakilderSubsection title="Test-søk">
        <MeilisearchSearchForm
          query={query}
          setQuery={setQuery}
          searchBusy={searchBusy}
          onSearch={() => void runSearch()}
        />
        <MeilisearchSearchResults state={searchState} />
      </DatakilderSubsection>
    </section>
  );
}

const meilisearchColumns: AdminResponsiveColumn<MeilisearchIndexOverviewRow>[] = [
  {
    id: 'label',
    header: 'Indeks',
    mobileLabel: 'Indeks',
    cell: (row: MeilisearchIndexOverviewRow) => (
      <span className="text-sm font-medium text-foreground">{row.label}</span>
    ),
  },
  {
    id: 'docs',
    header: 'Dokumenter',
    mobileLabel: 'Dokumenter',
    headerClassName: 'text-right',
    className: 'text-right tabular-nums',
    cell: (row: MeilisearchIndexOverviewRow) =>
      row.statsLoadFailed ? (
        <span className="text-destructive" title="Kunne ikke laste indeksstatistikk">
          Feilet
        </span>
      ) : (
        formatInt(row.numberOfDocuments)
      ),
  },
  {
    id: 'indexing',
    header: 'Indekserer',
    mobileLabel: 'Indekserer',
    cell: (row: MeilisearchIndexOverviewRow) => row.statsLoadFailed ? 'Ukjent' : row.isIndexing ? 'Ja' : 'Nei',
  },
  {
    id: 'updated',
    header: 'Oppdatert',
    mobileLabel: 'Oppdatert',
    cell: (row: MeilisearchIndexOverviewRow) => row.statsLoadFailed ? 'Ukjent' : formatNbDate(row.updatedAt),
  },
];

function MeilisearchSearchForm({
  query,
  setQuery,
  searchBusy,
  onSearch,
}: {
  query: string;
  setQuery: (value: string) => void;
  searchBusy: boolean;
  onSearch: () => void;
}) {
  return (
    <form
      className="flex flex-col gap-2 sm:flex-row"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch();
      }}
    >
      <Input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Skriv et testord"
        className="min-h-11"
        aria-label="Test-søk i tverrsøk"
      />
      <Button type="submit" className="min-h-11" disabled={searchBusy}>
        {searchBusy ? 'Søker…' : 'Kjør test-søk'}
      </Button>
    </form>
  );
}

function MeilisearchSearchResults({
  state,
}: {
  state: SearchLoad;
}) {
  if (state.status === 'idle') return <p className="text-sm text-muted-foreground">Kjør et test-søk for å se treff.</p>;
  if (state.status === 'loading') {
    return <p className="text-sm text-muted-foreground">Søker…</p>;
  }
  if (state.status === 'error') {
    return <p className="text-sm text-destructive">{state.message}</p>;
  }
  if (state.data.hits.length === 0) {
    return <p className="text-sm text-muted-foreground">Ingen treff.</p>;
  }
  return (
    <ul
      className="space-y-2"
      data-testid="admin-datakilder-meilisearch-search-hits"
    >
      {state.data.hits.map((hit) => (
        <li
          key={hit.id ?? hit.title}
          className="rounded-lg border border-border bg-card p-3 text-sm"
        >
          <p className="font-medium text-foreground">{hit.title}</p>
          {hit.excerpt ? (
            <p className="mt-1 text-muted-foreground line-clamp-2">{hit.excerpt}</p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

type Props = {
  initialTab: AdminDatakilderIndeksTabId;
  initialKilder: AdminKildeOverview;
  initialEmbeddings: AdminEmbeddingCoverage;
  apiBasePath?: string;
  /** Rute for fanenavigasjon (router.replace). E2E-harness bruker /e2e/… */
  pageBasePath?: string;
};

export default function AdminDatakilderIndeksClient({
  initialTab,
  initialKilder,
  initialEmbeddings,
  apiBasePath = '/api/admin/datakilder-indeks',
  pageBasePath = routes.adminDatakilderIndeks,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminDatakilderIndeksTabId>(initialTab);
  const ingestionDetailsRef = useRef<HTMLDetailsElement>(null);
  const [refreshPending, startRefresh] = useTransition();

  const [ingestionLoad, setIngestionLoad] = useState<AsyncLoad<DatakilderIndeksIngestionPayload>>({
    status: 'loading',
  });
  const [meiliLoad, setMeiliLoad] = useState<AsyncLoad<DatakilderIndeksMeilisearchPayload>>({
    status: 'loading',
  });
  const [embedQueueLoad, setEmbedQueueLoad] = useState<AsyncLoad<DatakilderIndeksEmbedQueuePayload>>({
    status: 'loading',
  });
  const [catchupBusy, setCatchupBusy] = useState(false);
  const [catchupMessage, setCatchupMessage] = useState<string | null>(null);

  const loadIngestion = useCallback(async () => {
    setIngestionLoad({ status: 'loading' });
    try {
      const res = await fetch(`${apiBasePath}/ingestion`, { cache: 'no-store' });
      if (!res.ok) {
        setIngestionLoad({ status: 'error', message: 'Kunne ikke laste innhentingstjenester.' });
        return;
      }
      setIngestionLoad({
        status: 'ready',
        data: (await res.json()) as DatakilderIndeksIngestionPayload,
      });
    } catch {
      setIngestionLoad({ status: 'error', message: 'Kunne ikke laste innhentingstjenester.' });
    }
  }, [apiBasePath]);

  const loadMeili = useCallback(async () => {
    setMeiliLoad({ status: 'loading' });
    try {
      const res = await fetch(`${apiBasePath}/meilisearch`, { cache: 'no-store' });
      if (!res.ok) {
        setMeiliLoad({ status: 'error', message: 'Kunne ikke laste tverrsøk.' });
        return;
      }
      setMeiliLoad({
        status: 'ready',
        data: (await res.json()) as DatakilderIndeksMeilisearchPayload,
      });
    } catch {
      setMeiliLoad({ status: 'error', message: 'Kunne ikke laste tverrsøk.' });
    }
  }, [apiBasePath]);

  const loadEmbedQueue = useCallback(async () => {
    setEmbedQueueLoad({ status: 'loading' });
    try {
      const res = await fetch(`${apiBasePath}/embed-queue`, { cache: 'no-store' });
      if (!res.ok) {
        setEmbedQueueLoad({ status: 'error', message: 'Kunne ikke laste tekstvektor-kø.' });
        return;
      }
      setEmbedQueueLoad({
        status: 'ready',
        data: (await res.json()) as DatakilderIndeksEmbedQueuePayload,
      });
    } catch {
      setEmbedQueueLoad({ status: 'error', message: 'Kunne ikke laste tekstvektor-kø.' });
    }
  }, [apiBasePath]);

  useEffect(() => {
    void loadIngestion();
    void loadMeili();
    void loadEmbedQueue();
  }, [loadIngestion, loadMeili, loadEmbedQueue]);

  const tabs = useMemo(() => [...ADMIN_DATAKILDER_INDEKS_TABS], []);

  const onSelectTab = (id: string) => {
    const next = id as AdminDatakilderIndeksTabId;
    setTab(next);
    router.replace(datakilderIndeksHref(next, pageBasePath), { scroll: false });
  };
  const showTab = (next: AdminDatakilderIndeksTabId) => {
    onSelectTab(next);
    const tabButton = document.getElementById(`datakilder-${next}`);
    tabButton?.focus({ preventScroll: true });
    tabButton?.scrollIntoView({ block: 'start' });
  };

  const queueSummary = summarizeEmbedQueue(embedQueueLoad);
  const embedQueuePending = queueSummary.pending;
  // Prevent the detailed view from falling back to an old coverage count when
  // the separate pipeline measurement is loading, unavailable or unconfigured.
  const embedQueuePipelineMessage = queueSummary.queueMessage;
  const refreshing = refreshPending || [ingestionLoad, meiliLoad, embedQueueLoad].some((load) => load.status === 'loading');
  const refreshMeasurements = () => {
    if (refreshing) return;
    void loadIngestion();
    void loadMeili();
    void loadEmbedQueue();
    startRefresh(() => router.refresh());
  };
  const showIngestion = () => {
    if (!ingestionDetailsRef.current) return;
    ingestionDetailsRef.current.open = true;
    ingestionDetailsRef.current.scrollIntoView({ block: 'nearest' });
    ingestionDetailsRef.current.querySelector('summary')?.focus({ preventScroll: true });
  };

  const runEmbeddingCatchup = async () => {
    const confirmed = window.confirm(
      'Starte trygg oppfrisking av tekstvektorer? Dette legger jobber i kø uten å slette eksisterende data.',
    );
    if (!confirmed) return;
    setCatchupBusy(true);
    setCatchupMessage(null);
    try {
      const res = await fetch(`${apiBasePath}/embeddings/catchup`, { method: 'POST' });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setCatchupMessage(json.error ?? 'Oppfrisking feilet.');
        return;
      }
      setCatchupMessage(json.message ?? 'Oppfrisking startet.');
      await loadEmbedQueue();
    } catch {
      setCatchupMessage('Oppfrisking feilet.');
    } finally {
      setCatchupBusy(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="admin-datakilder-indeks-root">
      <AdminBackLink />
      <div className="flex items-start gap-3">
        <Database className="mt-1 h-6 w-6 shrink-0 text-brand" aria-hidden />
        <PageHeader
          as="h2"
          title="Datakilder og indeks"
          description="Kilder i databasen, tverrsøk og tekstvektorer, samt status for innhentingstjenester."
        />
      </div>

      <AdminPhase3HubLinks current="datakilder" />

      <DatakilderStatusWorkspace
        sources={initialKilder}
        coverage={initialEmbeddings}
        ingestion={ingestionLoad}
        queue={embedQueueLoad}
        meili={meiliLoad}
        refreshing={refreshing}
        onRefresh={refreshMeasurements}
        onSelectTab={showTab}
        onShowIngestion={showIngestion}
      />

      <details ref={ingestionDetailsRef} className="group min-w-0 rounded-2xl border border-border bg-card" data-testid="admin-datakilder-ingestion-details">
        <summary className={cn('flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-2xl px-4 py-3 text-sm font-medium text-foreground [&::-webkit-details-marker]:hidden', VURDER_FOCUS_RING)}>
          Innhentingstjenester, overvåkede kilder og nylige feil
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
        </summary>
        <div className="border-t border-border p-3">
          <IngestionHealthSection load={ingestionLoad} />
        </div>
      </details>

      <AnimatedTabs
        tabs={tabs}
        activeId={tab}
        onSelect={onSelectTab}
        ariaLabel="Datakilder og indeks-faner"
        idPrefix="datakilder"
      />

      <div role="tabpanel" aria-labelledby={`datakilder-${tab}`}>
        {tab === 'kilder' ? (
          <AdminKilderClient initialData={initialKilder} embedded />
        ) : null}
        {tab === 'embeddings' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={catchupBusy}
                onClick={() => void runEmbeddingCatchup()}
              >
                {catchupBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                Oppfrisk tekstvektor-kø
              </Button>
            </div>
            {catchupMessage ? (
              <p role="status" className="text-sm text-muted-foreground">
                {catchupMessage}
              </p>
            ) : null}
            <AdminEmbeddingsClient
              initialData={initialEmbeddings}
              embedded
              embedQueuePending={embedQueuePending}
              embedQueuePipelineMessage={embedQueuePipelineMessage}
            />
          </div>
        ) : null}
        {tab === 'meilisearch' ? (
          <MeilisearchPanel apiBasePath={apiBasePath} load={meiliLoad} onReload={() => void loadMeili()} />
        ) : null}
      </div>
    </div>
  );
}