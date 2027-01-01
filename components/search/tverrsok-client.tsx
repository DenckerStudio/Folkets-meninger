'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/empty-state';
import { useSearchParams } from 'next/navigation';
import { Input } from '@/components/ui/input';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import {
  filterTverrsokHitsByKind,
  TVERRSOK_KIND_FILTER_OPTIONS,
  type TverrsokKindFilterId,
} from '@/lib/search/tverrsok-kind-filter';
import { cn } from '@/lib/utils';
import type { MeiliCrossSearchKind, TverrsokPublicHit } from '@/lib/meilisearch/types';
import { sanitizeSearchQueryForLog } from '@/lib/search/search-query-sanitize';
import { trackRybbitEvent } from '@/lib/analytics/rybbit-events';
import { FormbricksSearchFeedbackBlock } from '@/components/formbricks/formbricks-search-feedback-block';

const KIND_LABELS: Record<MeiliCrossSearchKind, string> = {
  sak: 'Sak',
  horing: 'Høring',
  blogg: 'Blogg',
  sporsmal: 'Spørsmål',
  politiker_media: 'I media',
  party_promise: 'Partiløfte',
};

const DEBOUNCE_MS = 280;
const INPUT_ID = 'tverrsok-query';

type SearchResponse = {
  ok?: boolean;
  mode?: string;
  hits?: TverrsokPublicHit[];
  error?: string;
};

export function TverrsokClient() {
  const searchParams = useSearchParams();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<{ query: string; mode: string; hits: TverrsokPublicHit[] } | null>(null);
  const [kindFilter, setKindFilter] = useState<TverrsokKindFilterId>('all');
  const [attempt, setAttempt] = useState(0);
  const [searchFeedbackOpen, setSearchFeedbackOpen] = useState(false);
  const trimmedQuery = query.trim();
  const settled = result?.query === trimmedQuery ? result : null;
  const loading = trimmedQuery.length >= 2 && settled === null;
  const mode = settled?.mode ?? 'idle';
  const hits = settled?.hits ?? [];
  const SEARCH_FEEDBACK_DWELL_MS = 4000;

  useEffect(() => {
    if (searchParams.get('focus') === '1') {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [searchParams]);

  useEffect(() => {
    if (trimmedQuery.length < 2) return;
    const controller = new AbortController();
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/dashboard/tverrsok?q=${encodeURIComponent(trimmedQuery)}`, {
          signal: controller.signal,
        });
        const data = (await res.json()) as SearchResponse;
        if (cancelled) return;
        if (data.mode === 'disabled') {
          setResult({ query: trimmedQuery, mode: 'disabled', hits: [] });
          return;
        }
        if (!res.ok || data.ok === false || !Array.isArray(data.hits) || data.mode === 'error') {
          throw new Error('Search request failed');
        }
        setResult({ query: trimmedQuery, mode: data.mode ?? 'meilisearch', hits: data.hits });
        const sanitized = sanitizeSearchQueryForLog(trimmedQuery);
        if (sanitized.shouldLog) {
          trackRybbitEvent('site_search', { query: sanitized.query, result_count: data.hits.length });
        }
      } catch {
        if (!cancelled) setResult({ query: trimmedQuery, mode: 'error', hits: [] });
      }
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [trimmedQuery, attempt]);

  const visibleHits = filterTverrsokHitsByKind(hits, kindFilter);

  useEffect(() => {
    if (loading || trimmedQuery.length < 2 || mode === 'disabled' || mode === 'error') {
      setSearchFeedbackOpen(false);
      return undefined;
    }
    if (visibleHits.length === 0 && mode !== 'idle') {
      setSearchFeedbackOpen(true);
      return undefined;
    }
    if (visibleHits.length === 0) {
      setSearchFeedbackOpen(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setSearchFeedbackOpen(true), SEARCH_FEEDBACK_DWELL_MS);
    return () => window.clearTimeout(timer);
  }, [loading, trimmedQuery, visibleHits.length, mode, kindFilter]);

  return (
    <div className="space-y-5">
      <SurfaceCard padded={false} className="space-y-4 p-4 sm:p-5">
        <div className="space-y-2">
          <label htmlFor={INPUT_ID} className="text-sm font-medium text-foreground">
            Søk på tvers
          </label>
          <Input
            ref={inputRef}
            id={INPUT_ID}
            value={query}
            onChange={(event) => {
              if (event.target.value.trim() !== trimmedQuery) {
                setResult(null);
                setSearchFeedbackOpen(false);
              }
              setQuery(event.target.value);
            }}
            placeholder="Politiker, tema, sak, blogg, spørsmål …"
            type="search"
            className="min-h-11 text-base"
            autoComplete="off"
          />
          <p className="text-sm text-muted-foreground">
            Søk i saker, høringer, blogg, spørsmål, partiprogram-løfter og NRK Debatten-standpunkt fra
            politikere.
          </p>
        </div>

        <div
          className="flex flex-wrap gap-2 border-t border-border pt-3"
          role="group"
          aria-label="Filtrer treff på type"
        >
          {TVERRSOK_KIND_FILTER_OPTIONS.map((option) => {
            const selected = kindFilter === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setKindFilter(option.id)}
                aria-pressed={selected}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors',
                  selected
                    ? 'border-brand bg-brand/10 text-brand'
                    : 'border-border bg-card text-foreground hover:bg-muted',
                )}
              >
                {option.label}
                {settled && mode !== 'error' && mode !== 'disabled' ? (
                  <span className="ml-1.5 text-xs tabular-nums opacity-80">
                    {filterTverrsokHitsByKind(hits, option.id).length}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

      </SurfaceCard>

      {trimmedQuery.length < 2 ? (
        <EmptyState compact title="Hva vil du finne?" description="Skriv minst to tegn for å søke på tvers av innholdet." icon={<Search className="h-7 w-7 text-muted-foreground" aria-hidden="true" />} />
      ) : loading ? (
        <div className="space-y-3" role="status" aria-live="polite">
          <p className="text-sm text-muted-foreground">Søker …</p>
          {[0, 1, 2].map(i => <div key={i} aria-hidden="true" className="h-24 rounded-2xl border border-border bg-muted/40 motion-safe:animate-pulse" />)}
        </div>
      ) : mode === 'disabled' ? (
        <EmptyState compact title="Tverrsøk er midlertidig utilgjengelig" description="Du kan fortsatt søke i de enkelte listene i dashboardet." />
      ) : mode === 'error' ? (
        <EmptyState
          compact
          tone="error"
          title="Kunne ikke gjennomføre søket"
          description="Prøv igjen om litt."
          action={<button type="button" className="min-h-11 rounded-lg border border-border bg-card px-4 text-sm font-semibold hover:bg-muted" onClick={() => { setResult(null); setAttempt(value => value + 1); }}>Prøv igjen</button>}
        />
      ) : visibleHits.length === 0 ? (
        <EmptyState
          compact
          title={`Ingen treff for «${trimmedQuery}»`}
          description={kindFilter === 'all' ? 'Prøv et annet søkeord.' : 'Ingen treff i valgt kategori. Prøv alle typer.'}
          action={kindFilter !== 'all' ? <button type="button" className="min-h-11 rounded-lg border border-border bg-card px-4 text-sm font-semibold hover:bg-muted" onClick={() => setKindFilter('all')}>Vis alle typer</button> : undefined}
        />
      ) : (
        <section className="space-y-3" aria-label="Søketreff">
          <h2 className="text-base font-semibold text-foreground" aria-live="polite">
            Søketreff <span className="font-normal text-muted-foreground">{visibleHits.length}</span>
          </h2>
          <ul className="space-y-3">
            {visibleHits.map(hit => (
              <li key={hit.id}>
                <SurfaceCard padded={false} className="motion-safe:transition-shadow hover:shadow-md">
                  <Link href={hit.href} className="group flex min-h-11 items-start justify-between gap-3 rounded-2xl p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span className="rounded-full border border-border bg-muted/50 px-2 py-0.5">{KIND_LABELS[hit.kind]}</span>
                        <span>{hit.sourceLabel}</span>
                      </div>
                      <h3 className="break-words text-base font-semibold text-foreground group-hover:text-brand motion-safe:transition-colors">{hit.title}</h3>
                      {hit.excerpt ? <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{hit.excerpt}</p> : null}
                    </div>
                    <ArrowRight className="mt-1 h-5 w-5 shrink-0 text-brand motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                </SurfaceCard>
              </li>
            ))}
          </ul>
        </section>
      )}

      <FormbricksSearchFeedbackBlock open={searchFeedbackOpen && !loading && mode !== 'error' && mode !== 'disabled' && trimmedQuery.length >= 2} />
    </div>
  );
}