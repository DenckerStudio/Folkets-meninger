'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { cn } from '@/lib/utils';
import type { MeiliCrossSearchKind, TverrsokPublicHit } from '@/lib/meilisearch/types';

const KIND_LABELS: Record<MeiliCrossSearchKind, string> = {
  sak: 'Sak',
  horing: 'Høring',
  blogg: 'Blogg',
  sporsmal: 'Spørsmål',
  politiker_media: 'I media',
  party_promise: 'Partiløfte',
};

const DEBOUNCE_MS = 280;

type SearchResponse = {
  ok?: boolean;
  mode?: string;
  hits?: TverrsokPublicHit[];
  error?: string;
};

export function TverrsokClient() {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [hits, setHits] = useState<TverrsokPublicHit[]>([]);
  const [mode, setMode] = useState<string>('idle');
  const [loading, setLoading] = useState(false);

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
      setHits(Array.isArray(data.hits) ? data.hits : []);
      setMode(data.mode ?? (res.ok ? 'meilisearch' : 'error'));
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

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <label htmlFor="tverrsok-query" className="text-sm font-medium text-foreground">
          Søk på tvers
        </label>
        <Input
          id="tverrsok-query"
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

      {!loading && debounced.length >= 2 && hits.length === 0 && mode !== 'disabled' ? (
        <p className="text-sm text-muted-foreground">Ingen treff for «{debounced}».</p>
      ) : null}

      <ul className="space-y-3" aria-live="polite">
        {hits.map((hit) => (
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
    </div>
  );
}