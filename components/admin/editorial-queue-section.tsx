'use client';

import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, RefreshCw, Search } from 'lucide-react';
import { GodkjenningQueueRow } from '@/components/admin/godkjenning-queue-row';
import { weakDraftSectionLabel } from '@/lib/admin/godkjenning/weak-drafts';
import { AdminEmptyState } from '@/components/admin/animated/admin-empty-state';
import { AdminAnimatedGroup } from '@/components/admin/animated/animated-group';
import { AdminSkeleton } from '@/components/admin/animated/admin-skeleton';
import { FilterTokenBar } from '@/components/ui/filter-token-bar';
import {
  bucketEditorialQueueByOsloWeek,
  formatOsloWeekRangeLabel,
  startOfIsoWeekOslo,
  addOsloCalendarDays,
} from '@/lib/admin/redaksjonspult/weekly-calendar';
import {
  archiveVersion,
  EDITORIAL_CONTENT_TYPE_LABELS,
  EDITORIAL_QUEUE_CONTENT_TYPES,
  type EditorialQueueItem,
} from '@/lib/admin/redaksjonspult/types';
import { editorialQueueItemNeedsOwnerApproval } from '@/lib/admin/godkjenning/queue-approval';
import {isBlogOnlyQueue,parseBlogQueueReadState,type BlogQueueReadState} from '@/lib/admin/godkjenning/blog-queue-read-state';
import { countPendingEditorialQueueItems } from '@/lib/admin/godkjenning/pending-count-queue';
import { queueLoadShouldClearError } from '@/lib/admin/redaksjonspult/editorial-queue-error-latch';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

const TYPE_OPTIONS = [
  { value: 'alle', label: 'Alle typer' },
  ...EDITORIAL_QUEUE_CONTENT_TYPES.map((value) => ({
    value,
    label: EDITORIAL_CONTENT_TYPE_LABELS[value],
  })),
];

type EditorialQueueSectionProps = {
  /** EditorialQueueContentType eller `alle`. */
  typeFilter: string;
  /** Skjul typevelger når overordnet fane styrer typen. */
  hideTypeFilter?: boolean;
  selectedItemKey?: string | null;
  onSelectItem?: (key: string | null) => void;
  refreshToken?: number;
  batchEnabled?: boolean;
  onBatchComplete?: () => void;
  queueApiPath?: string;
  batchApiPath?: string;
  className?: string;
  highlightPollId?: string | null;
  /** Controlled by the approval workspace URL when supplied. */
  queueView?: QueueView;
  onQueueViewChange?: (view: QueueView) => void;
};

const BATCH_TYPES = new Set<EditorialQueueItem['contentType']>(['sammendrag', 'oversettelse']);

const VISIBLE_ROW_LIMIT = 8;

export type QueueView = 'pending' | 'archive';

export function EditorialQueueSection({
  typeFilter,
  hideTypeFilter = false,
  selectedItemKey = null,
  onSelectItem,
  refreshToken = 0,
  batchEnabled = false,
  onBatchComplete,
  queueApiPath = '/api/admin/redaksjonspult/queue',
  batchApiPath = '/api/admin/godkjenning/batch',
  className,
  highlightPollId = null,
  queueView: controlledQueueView,
  onQueueViewChange,
}: EditorialQueueSectionProps) {
  const [items, setItems] = useState<EditorialQueueItem[]>([]);
  const [weakItems, setWeakItems] = useState<EditorialQueueItem[]>([]);
  const [localQueueView, setLocalQueueView] = useState<QueueView>('pending');
  const queueView = controlledQueueView ?? localQueueView;
  const [showWeak, setShowWeak] = useState(false);
  const [showAllRows, setShowAllRows] = useState(false);
  const [autoArchiveBanner, setAutoArchiveBanner] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [pending, startTransition] = useTransition();
  const [loadState, setLoadState] = useState<{ scope: string; status: 'loading' | 'ready' | 'error'; blogReadState?:BlogQueueReadState } | null>(null);
  const scope = JSON.stringify([typeFilter, search.trim(), queueView, refreshToken, queueApiPath]);
  const queueReady = !pending && loadState?.scope === scope && loadState.status === 'ready';
  const queueFailed = loadState?.scope === scope && loadState.status === 'error';
  const blogReadState=queueReady?loadState?.blogReadState:undefined;
  const blogReadIncomplete=blogReadState==='partial'||blogReadState==='unavailable';
  const [batchMessage, setBatchMessage] = useState('');
  const [showCalendar, setShowCalendar] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedBatch, setSelectedBatch] = useState<Set<string>>(() => new Set());
  const [batchSelectionScope, setBatchSelectionScope] = useState('');
  const loadGenerationRef = useRef(0);
  const batchErrorActiveRef = useRef(false);

  const load = useCallback((options?: { preserveError?: boolean }) => {
    const generation = loadGenerationRef.current + 1;
    loadGenerationRef.current = generation;

    startTransition(async () => {
      setLoadState({ scope, status: 'loading' });
      // The loaded set and ordering may change, even with the same filters.
      // Require a fresh explicit selection after any reload.
      setSelectedBatch(new Set());
      if (
        queueLoadShouldClearError(options, {
          batchErrorActive: batchErrorActiveRef.current,
        })
      ) {
        setError('');
      }
      const params = new URLSearchParams();
      if (typeFilter !== 'alle') params.set('type', typeFilter);
      if (search.trim()) params.set('q', search.trim());
      params.set('view', queueView);
      try {
        const res = await fetch(`${queueApiPath}?${params.toString()}`);
        let json: {
          items?: EditorialQueueItem[];
          weakItems?: EditorialQueueItem[];
          autoArchivedCount?: number;
          error?: string;
          blogReadState?:unknown;
        };
        try {
          json = (await res.json()) as typeof json;
        } catch {
          if (generation !== loadGenerationRef.current) return;
          setItems([]);
          setWeakItems([]);
          setLoadState({ scope, status: 'error' });
          setError('Kunne ikke lese svar fra serveren.');
          return;
        }
        if (generation !== loadGenerationRef.current) {
          return;
        }
        if (!res.ok) {
          setItems([]);
          setWeakItems([]);
          setLoadState({ scope, status: 'error' });
          setError(typeof json.error === 'string' ? json.error : 'Kunne ikke laste køen.');
          return;
        }
        const blogOnly=isBlogOnlyQueue(typeFilter.split(',') as EditorialQueueItem['contentType'][]);
        if(blogOnly&&(!Array.isArray(json.items)||!Array.isArray(json.weakItems))){
          setItems([]);setWeakItems([]);
          setLoadState({scope,status:'error'});
          setError('CMS-køens svar kunne ikke verifiseres.');
          return;
        }
        setLoadState({ scope, status: 'ready', ...(blogOnly?{blogReadState:parseBlogQueueReadState(json.blogReadState)}:{}) });
        setItems(json.items ?? []);
        setWeakItems(json.weakItems ?? []);
        const archivedCount = json.autoArchivedCount ?? 0;
        if (archivedCount > 0) {
          setAutoArchiveBanner(`${archivedCount} utkast ble arkivert automatisk`);
        }
      } catch {
        if (generation !== loadGenerationRef.current) return;
        setItems([]);
        setWeakItems([]);
        setLoadState({ scope, status: 'error' });
        setError('Nettverksfeil ved lasting av køen.');
      }
    });
  }, [queueApiPath, queueView, search, typeFilter, scope]);

  useEffect(() => {
    batchErrorActiveRef.current = false;
  }, [search, typeFilter]);

  const latestLoad = useRef(load);
  useLayoutEffect(() => {
    latestLoad.current = load;
  }, [load]);
  useEffect(() => {
    load();
  }, [load, refreshToken]);

  // Mutations can finish after switching views or typing a search. Reload the
  // current view, not the filters captured when the mutation started.
  const reloadCurrent = (options?: { preserveError?: boolean }) => latestLoad.current(options);

  const archiveApiPath =
    queueApiPath === '/api/admin/redaksjonspult/queue'
      ? '/api/admin/godkjenning/queue/archive'
      : '/api/e2e/godkjenning-queue/archive';

  const postArchiveAction = async (
    body: Record<string, unknown>,
  ): Promise<{ ok: boolean; error?: string }> => {
    const res = await fetch(archiveApiPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) return { ok: false, error: json.error ?? 'Handlingen feilet.' };
    return { ok: true };
  };

  const changeView = (view: QueueView) => {
    if (view === queueView) return;
    if (onQueueViewChange) onQueueViewChange(view);
    else setLocalQueueView(view);
    setSelectedBatch(new Set());
    setShowAllRows(false);
    setAutoArchiveBanner(null);
  };

  const changeSearch = (value: string) => {
    setSearch(value);
    setSelectedBatch(new Set());
    setShowAllRows(false);
  };

  const visibleItems = useMemo(() => {
    if (showAllRows) return items;
    return items.slice(0, VISIBLE_ROW_LIMIT);
  }, [items, showAllRows]);

  // Never submit hidden, archived, stale or no-longer-eligible rows.
  const batchKeys = queueReady && queueView === 'pending' && batchEnabled && batchSelectionScope === scope
    ? visibleItems.filter((item) => BATCH_TYPES.has(item.contentType) && editorialQueueItemNeedsOwnerApproval(item) &&
        selectedBatch.has(item.key)).map((item) => item.key)
    : [];

  const runBatchApprove = () => {
    const keys = batchKeys;
    if (pending || !queueReady || queueView !== 'pending') return;
    if (keys.length === 0) return;
    startTransition(async () => {
      batchErrorActiveRef.current = false;
      setBatchMessage('');
      setError('');
      let json: {
        okCount?: number;
        skippedCount?: number;
        failed?: Array<{ key: string; error: string }>;
        error?: string;
      };
      try {
        const res = await fetch(batchApiPath, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'approve_vurdering', keys }),
        });
        try {
          json = (await res.json()) as typeof json;
        } catch {
          batchErrorActiveRef.current = true;
          setError('Kunne ikke lese svar fra serveren.');
          reloadCurrent({ preserveError: true });
          return;
        }
        if (!res.ok) {
          batchErrorActiveRef.current = true;
          setError(typeof json.error === 'string' ? json.error : 'Batch-godkjenning feilet.');
          reloadCurrent({ preserveError: true });
          return;
        }
      } catch {
        batchErrorActiveRef.current = true;
        setError('Nettverksfeil ved batch-godkjenning.');
        reloadCurrent({ preserveError: true });
        return;
      }
      const failed = json.failed ?? [];
      const approved = json.okCount ?? 0;
      const skipped = json.skippedCount ?? 0;
      setBatchMessage(
        failed.length === 0
          ? `Godkjente ${approved} utkast${skipped > 0 ? ` (${skipped} hoppet over)` : ''}.`
          : `Delvis fullført: ${approved} godkjent, ${skipped} hoppet over, ${failed.length} feilet.`,
      );
      batchErrorActiveRef.current = false;
      setSelectedBatch(new Set());
      reloadCurrent();
      onBatchComplete?.();
    });
  };

  const toggleBatchKey = (key: string) => {
    setBatchSelectionScope(scope);
    setSelectedBatch((prev) => {
      const next = new Set(batchSelectionScope === scope ? prev : []);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const weekStart = useMemo(() => {
    const anchor = addOsloCalendarDays(startOfIsoWeekOslo(new Date()), weekOffset * 7);
    return anchor;
  }, [weekOffset]);

  const calendarBuckets = useMemo(
    () => bucketEditorialQueueByOsloWeek(items, weekStart),
    [items, weekStart],
  );

  const pendingQueueCount = useMemo(() => countPendingEditorialQueueItems(items), [items]);

  const openItem = (key: string | null) => {
    onSelectItem?.(key);
  };

  return (
    <div className={cn('min-w-0 space-y-4', className)}>
      <section className="min-w-0 space-y-3 rounded-2xl border border-border bg-card p-3 sm:p-4" aria-label="Køoversikt og filtre">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={queueView === 'pending'}
          onClick={() => changeView('pending')}
          className={cn(
            'min-h-11 rounded-xl px-4 text-sm font-medium',
            queueView === 'pending'
              ? 'bg-brand text-brand-foreground'
              : 'border border-border bg-card text-foreground',
            VURDER_FOCUS_RING,
          )}
          data-testid="godkjenning-queue-view-pending"
        >
          Til godkjenning
        </button>
        <button
          type="button"
          aria-pressed={queueView === 'archive'}
          onClick={() => changeView('archive')}
          className={cn(
            'min-h-11 rounded-xl px-4 text-sm font-medium',
            queueView === 'archive'
              ? 'bg-brand text-brand-foreground'
              : 'border border-border bg-card text-foreground',
            VURDER_FOCUS_RING,
          )}
          data-testid="godkjenning-queue-view-archive"
        >
          Vis arkiv / tidligere
        </button>
      </div>
      {queueView === 'archive' ? (
        <p className="text-sm text-muted-foreground">Arkivet inkluderer utløpte bloggutkast. Gjenoppretting sender et valgt utkast tilbake til vurdering, ikke publisering.</p>
      ) : null}
      {autoArchiveBanner ? (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm text-foreground"
          role="status"
          data-testid="godkjenning-auto-archive-banner"
        >
          <span>{autoArchiveBanner}</span>
          <button
            type="button"
            className="font-medium text-brand hover:underline"
            onClick={() => changeView('archive')}
          >
            Vis
          </button>
        </div>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        {hideTypeFilter ? null : (
          <FilterTokenBar
            aria-label="Filtrer utkastkø"
            className="max-w-full flex-1"
            tokens={[
              {
                id: 'type',
                label: 'Type',
                value: typeFilter,
                options: TYPE_OPTIONS,
                onChange: () => {},
              },
            ]}
          />
        )}
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            type="search"
            value={search}
            onChange={(event) => changeSearch(event.target.value)}
            placeholder="Søk i tittel eller ingress"
            className={cn(
              'min-h-11 w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-3 text-sm text-foreground placeholder:text-muted-foreground',
              VURDER_FOCUS_RING,
            )}
            aria-label="Søk i utkastkøen"
          />
        </div>
        <button
          type="button"
          aria-expanded={showCalendar}
          onClick={() => setShowCalendar((value) => !value)}
          className={cn(
            'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted/40',
            VURDER_FOCUS_RING,
          )}
        >
          <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
          {showCalendar ? 'Skjul ukekalender' : 'Vis ukekalender'}
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <p className="text-sm text-muted-foreground" role="status" data-testid="godkjenning-result-count">
          {queueReady
            ? blogReadIncomplete ? `${items.length} mottatte utkast · ikke fullstendig bekreftet` : `${items.length} utkast i innlastet ${queueView === 'archive' ? 'arkiv' : 'kø'}${queueView === 'pending' && weakItems.length ? ` · ${weakItems.length} svake utkast separat` : ''}`
            : queueFailed ? 'Køen kunne ikke lastes.' : 'Laster utkast…'}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {search ? (
            <button type="button" onClick={() => changeSearch('')} className={cn('min-h-11 rounded-lg px-3 text-sm font-medium text-brand hover:underline', VURDER_FOCUS_RING)}>Nullstill søk</button>
          ) : null}
          <button type="button" onClick={() => { setSelectedBatch(new Set()); reloadCurrent(); }} disabled={!queueReady && !queueFailed}
            className={cn('inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium hover:bg-muted/40 disabled:opacity-50', VURDER_FOCUS_RING)}>
            <RefreshCw className="h-4 w-4" aria-hidden /> Oppdater
          </button>
        </div>
      </div>
      </section>

      {blogReadIncomplete && (
        <p className="rounded-xl border border-border bg-muted/30 p-3 text-sm text-foreground" role="status" data-testid="blog-queue-read-warning">
          {blogReadState==='unavailable'
            ? 'Bloggutkast fra CMS kunne ikke lastes eller verifiseres. Eventuelle innlastede rader vises, men køen kan ikke bekreftes tom.'
            : 'Visningen kan være ufullstendig. Det kan finnes flere bloggutkast enn de som er innlastet.'}
        </p>
      )}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {batchMessage ? (
        <p className="text-sm text-muted-foreground" role="status">
          {batchMessage}
        </p>
      ) : null}

      {batchEnabled && queueView === 'pending' && queueReady ? (
        <div
          className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted/20 p-3"
          data-testid="godkjenning-batch-bar"
        >
          <p className="text-sm text-foreground">
            Batch: velg sammendrag og oversettelser, deretter godkjenn uten å overskrive manuelle
            vurderinger.
          </p>
          <button
            type="button"
            disabled={pending || batchKeys.length === 0}
            onClick={runBatchApprove}
            className={cn(
              'inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-brand-foreground hover:opacity-90 disabled:opacity-50',
              VURDER_FOCUS_RING,
            )}
          >
            Godkjenn valgte ({batchKeys.length})
          </button>
        </div>
      ) : null}

      {showCalendar && queueReady ? (
        <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Ukekalender</h2>
              <p className="text-xs text-muted-foreground">
                Uke {formatOsloWeekRangeLabel(weekStart)} · Europe/Oslo · aktivitet på utkast
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setWeekOffset((value) => value - 1)}
                className={cn(
                  'inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border hover:bg-muted/40',
                  VURDER_FOCUS_RING,
                )}
                aria-label="Forrige uke"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className={cn(
                  'inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-sm font-medium text-brand hover:underline',
                  VURDER_FOCUS_RING,
                )}
              >
                Denne uken
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset((value) => value + 1)}
                className={cn(
                  'inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border hover:bg-muted/40',
                  VURDER_FOCUS_RING,
                )}
                aria-label="Neste uke"
              >
                <ChevronRight className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </div>
          <CalendarWeekGrid buckets={calendarBuckets} onSelectItem={onSelectItem} />
        </section>
      ) : null}

      {!queueReady && !queueFailed ? (
        <div className="space-y-3" aria-live="polite">
          <AdminSkeleton className="h-24 rounded-2xl" />
          <AdminSkeleton className="h-24 rounded-2xl" />
          <p className="sr-only">Laster utkastkø…</p>
        </div>
      ) : null}

      {queueReady && !blogReadIncomplete && items.length === 0 ? (
        <AdminEmptyState
          title={search.trim() ? 'Ingen treff' : queueView === 'archive' ? 'Ingen utkast i arkivet' : weakItems.length ? 'Ingen ordinære utkast' : 'Ingen utkast i køen'}
          description={search.trim() ? 'Prøv et annet søk eller nullstill søket.' : queueView === 'archive' ? 'Arkiverte utkast for valgt type vises her.' : weakItems.length ? 'Svake utkast er tilgjengelige i egen seksjon nedenfor.' : 'Når blogg-, debatt- eller avstemningsutkast trenger redaksjonell oppfølging, samles de her.'}
          className="py-10"
        />
      ) : null}

      <p className="sr-only" data-testid="godkjenning-queue-pending-count" aria-live="polite">
        {queueReady && !blogReadIncomplete ? pendingQueueCount : ''}
      </p>

      {queueReady && queueView === 'pending' && weakItems.length > 0 ? (
        <details
          className="rounded-2xl border border-border bg-muted/20 px-4 py-3"
          data-testid="godkjenning-weak-drafts"
          open={showWeak}
          onToggle={(event) => setShowWeak((event.target as HTMLDetailsElement).open)}
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-medium text-foreground">
            <span>{weakDraftSectionLabel(weakItems.length)}</span>
            <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
          </summary>
          <div className="mt-3 space-y-2">
            <button
              type="button"
              className={cn(
                'min-h-11 w-full rounded-xl border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted/40',
                VURDER_FOCUS_RING,
              )}
              data-testid="godkjenning-weak-bulk-archive"
              onClick={async () => {
                if (
                  !window.confirm(
                    `Arkivere ${weakItems.length} svake utkast? Du kan angre i arkivvisningen.`,
                  )
                ) {
                  return;
                }
                setBatchMessage('');
                const result = await postArchiveAction({
                  action: 'bulk_weak',
                  versions: Object.fromEntries(weakItems.map((row) => [row.key, archiveVersion(row)])),
                  itemKeys: weakItems.map((row) => row.key),
                });
                if (!result.ok) {
                  setBatchMessage(result.error ?? 'Kunne ikke arkivere svake utkast.');
                }
                reloadCurrent();
              }}
            >
              Arkiver alle svake utkast
            </button>
            {weakItems.map((item) => (
              <GodkjenningQueueRow
                key={item.key}
                item={item}
                selected={selectedItemKey === item.key}
                archiveMode={false}
                onApprove={() => openItem(item.key)}
                onArchive={async () => {
                  const result = await postArchiveAction({
                    action: 'archive',
                    itemKey: item.key,
                    expectedAt: archiveVersion(item),
                    reason: 'svakt utkast',
                  });
                  if (!result.ok) setError(result.error ?? 'Kunne ikke arkivere.');
                  else reloadCurrent();
                }}
              />
            ))}
          </div>
        </details>
      ) : null}

      <div className="@container space-y-2" data-testid="godkjenning-queue-list">
      <AdminAnimatedGroup
        list
        className="space-y-2"
        preset="slide"
        aria-busy={pending}
      >
        {(queueReady ? visibleItems : []).map((item) => (
          <GodkjenningQueueRow
            key={item.key}
            item={item}
            selected={selectedItemKey === item.key}
            batchSelect={queueView === 'pending' && batchEnabled && BATCH_TYPES.has(item.contentType) && editorialQueueItemNeedsOwnerApproval(item)}
            batchChecked={batchSelectionScope === scope && selectedBatch.has(item.key)}
            onBatchToggle={() => toggleBatchKey(item.key)}
            archiveMode={queueView === 'archive'}
            onApprove={() => openItem(item.key)}
            onReject={() => openItem(item.key)}
            onEdit={() => openItem(item.key)}
            onArchive={async () => {
              const result = await postArchiveAction({
                action: 'archive',
                itemKey: item.key,
                expectedAt: archiveVersion(item),
              });
              if (!result.ok) setError(result.error ?? 'Kunne ikke arkivere.');
              else reloadCurrent();
            }}
            onRestore={async () => {
              if (item.canRestoreExpiredBlog) {
                try {
                  const response = await fetch('/api/admin/blog-drafts', {
                    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'restore', id: item.contentId, expectedAt: archiveVersion(item) }),
                  });
                  if (!response.ok) {
                    const data = await response.json().catch(() => ({}));
                    setError(typeof data.error === 'string' ? data.error : 'Kunne ikke gjenopprette bloggutkastet.');
                    return;
                  }
                  reloadCurrent();
                } catch {
                  setError('Kunne ikke gjenopprette bloggutkastet.');
                }
                return;
              }
              const result = await postArchiveAction({
                action: 'restore',
                itemKey: item.key,
                expectedAt: archiveVersion(item),
              });
              if (!result.ok) setError(result.error ?? 'Kunne ikke gjenopprette.');
              else reloadCurrent();
            }}
          />
        ))}
      </AdminAnimatedGroup>
      </div>
      {queueReady && items.length > VISIBLE_ROW_LIMIT && !showAllRows ? (
        <button
          type="button"
          className={cn(
            'min-h-11 w-full rounded-xl border border-border bg-card text-sm font-medium text-brand hover:bg-muted/30',
            VURDER_FOCUS_RING,
          )}
          onClick={() => setShowAllRows(true)}
          data-testid="godkjenning-queue-show-more"
        >
          Vis mer ({items.length - VISIBLE_ROW_LIMIT} til)
        </button>
      ) : null}
    </div>
  );
}

function CalendarWeekGrid(props: {
  buckets: ReturnType<typeof bucketEditorialQueueByOsloWeek>;
  onSelectItem?: (key: string | null) => void;
}) {
  return (
    <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-7">
      {props.buckets.map((bucket) => (
        <li
          key={bucket.day.dayKey}
          className="min-h-24 rounded-xl border border-border bg-muted/20 p-2"
        >
          <p className="text-xs font-semibold text-foreground">{bucket.day.label}</p>
          {bucket.items.length === 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">—</p>
          ) : (
            <ul className="mt-2 space-y-1">
              {bucket.items.slice(0, 4).map((item) => (
                <li key={item.key}>
                  {props.onSelectItem ? (
                    <button
                      type="button"
                      onClick={() => props.onSelectItem?.(item.key)}
                      className="block w-full truncate text-left text-xs text-brand hover:underline"
                      title={item.title}
                    >
                      {item.title}
                    </button>
                  ) : (
                    <Link
                      href={item.reviewHref}
                      className="block truncate text-xs text-brand hover:underline"
                      title={item.title}
                    >
                      {item.title}
                    </Link>
                  )}
                </li>
              ))}
              {bucket.items.length > 4 ? (
                <li className="text-xs text-muted-foreground">+{bucket.items.length - 4} til</li>
              ) : null}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}