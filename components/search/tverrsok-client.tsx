'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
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
  const [debounced, setDebounced] = useState('');
  const [hits, setHits] = useState<TverrsokPublicHit[]>([]);
  const [kindFilter, setKindFilter] = useState<TverrsokKindFilterId>('all');
  const [mode, setMode] = useState<string>('idle');
  const [loading, setLoading] = useState(false);
  const [searchFeedbackOpen, setSearchFeedbackOpen] = useState(false);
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
    const timer = window.setTimeout(() => setDebounced(query.trim()), DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query]);

  const runSearch = useCallback(async (q: string) => {
    if (q.length < 2) {
      setHits([]);
      setMode('idle');
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard/tverrsok?q=${encodeURIComponent(q)}`);
      const data = (await res.json()) as SearchResponse;
      const nextHits = Array.isArray(data.hits) ? data.hits : [];
      setHits(nextHits);
      setMode(data.mode ?? (res.ok ? 'meilisearch' : 'error'));
      setSearchFeedbackOpen(false);
      const sanitized = sanitizeSearchQueryForLog(q);
      if (res.ok && sanitized.shouldLog) {
        trackRybbitEvent('site_search', {
          query: sanitized.query,
          result_count: nextHits.length,
        });
      }
    } catch {
      setHits([]);
      setMode('error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void runSearch(debounced);
  }, [debounced, runSearch]);

  const visibleHits = filterTverrsokHitsByKind(hits, kindFilter);

  useEffect(() => {
    if (loading || debounced.length < 2 || mode === 'disabled' || mode === 'error') {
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
  }, [loading, debounced, visibleHits.length, mode, kindFilter]);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <label htmlFor={INPUT_ID} className="text-sm font-medium text-foreground">
          Søk på tvers
        </label>
        <Input
          ref={inputRef}
          id={INPUT_ID}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Politiker, tema, sak, blogg, spørsmål …"
          className="min-h-11 text-base"
          autoComplete="off"
        />
        <p className="text-sm text-muted-foreground">
          Søk i saker, høringer, blogg, spørsmål, partiprogram-løfter og NRK Debatten-standpunkt fra
          politikere.
        </p>
      </div>

      <div
        className="flex flex-wrap gap-2"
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
            </button>
          );
        })}
      </div>

      {mode === 'disabled' ? (
        <SurfaceCard className="p-4 text-sm text-muted-foreground" padded={false}>
          Tverrsøk er midlertidig utilgjengelig. Du kan fortsatt søke på hver enkelt liste i dashboardet.
        </SurfaceCard>
      ) : null}

      {loading ? (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Søker …
        </p>
      ) : null}

      {!loading && debounced.length >= 2 && visibleHits.length === 0 && mode !== 'disabled' ? (
        <p className="text-sm text-muted-foreground">
          Ingen treff for «{debounced}»
          {kindFilter === 'all' ? '' : ` i valgt kategori`}.
        </p>
      ) : null}

      <ul className="space-y-3" aria-live="polite">
        {visibleHits.map((hit) => (
          <li key={hit.id}>
            <SurfaceCard className="p-4" padded={false}>
              <Link
                href={hit.href}
                className="block min-h-11 space-y-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="rounded-full border border-border bg-muted/50 px-2 py-0.5">
                    {KIND_LABELS[hit.kind]}
                  </span>
                  <span>{hit.sourceLabel}</span>
                </div>
                <p className="text-base font-medium text-foreground">{hit.title}</p>
                {hit.excerpt ? (
                  <p className={cn('text-sm text-muted-foreground line-clamp-3')}>{hit.excerpt}</p>
                ) : null}
              </Link>
            </SurfaceCard>
          </li>
        ))}
      </ul>

      <FormbricksSearchFeedbackBlock open={searchFeedbackOpen} />
    </div>
  );
}