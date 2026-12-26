'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Command as CommandPrimitive } from 'cmdk';
import { ArrowRight, Search } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { routes } from '@/lib/routes';
import { sanitizeSearchQueryForLog } from '@/lib/search/search-query-sanitize';
import { trackRybbitEvent } from '@/lib/analytics/rybbit-events';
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
  hits?: TverrsokPublicHit[];
  error?: string;
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

type TverrsokCommandPaletteProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function TverrsokCommandPalette({ open, onOpenChange }: TverrsokCommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [hits, setHits] = useState<TverrsokPublicHit[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => setDebounced(query.trim()), DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [open, query]);

  useEffect(() => {
    if (open) return;
    const timer = window.setTimeout(() => {
      setQuery('');
      setDebounced('');
      setHits([]);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  const runSearch = useCallback(async (q: string) => {
    if (q.length < 2) {
      setHits([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard/tverrsok?q=${encodeURIComponent(q)}`);
      const data = (await res.json()) as SearchResponse;
      const nextHits = Array.isArray(data.hits) ? data.hits : [];
      setHits(nextHits);
      const sanitized = sanitizeSearchQueryForLog(q);
      if (res.ok && sanitized.shouldLog) {
        trackRybbitEvent('site_search', {
          query: sanitized.query,
          result_count: nextHits.length,
        });
      }
    } catch {
      setHits([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    void runSearch(debounced);
  }, [debounced, open, runSearch]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'k' && event.key !== 'K') return;
      if (!(event.metaKey || event.ctrlKey)) return;
      if (isEditableTarget(event.target)) return;
      event.preventDefault();
      onOpenChange(!open);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onOpenChange, open]);

  const grouped = hits.reduce<Record<string, TverrsokPublicHit[]>>((acc, hit) => {
    const key = hit.kind;
    acc[key] = acc[key] ?? [];
    acc[key].push(hit);
    return acc;
  }, {});

  const fullSearchHref =
    debounced.length >= 2
      ? `${routes.tverrsok}?q=${encodeURIComponent(debounced)}`
      : routes.tverrsok;

  return (
    <Dialog
      open={open}
      onClose={() => onOpenChange(false)}
      title="Søk"
      description="Søk på tvers av saker, blogg, høringer og mer."
      size="lg"
      className="p-0"
    >
      <CommandPrimitive
        className="flex max-h-[min(28rem,72vh)] flex-col overflow-hidden rounded-lg border border-border bg-popover"
        shouldFilter={false}
        loop
      >
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <CommandPrimitive.Input
            value={query}
            onValueChange={setQuery}
            placeholder="Søk etter sak, politiker, tema …"
            className="min-h-11 flex-1 bg-transparent py-3 text-base outline-none"
            autoComplete="off"
          />
        </div>
        <CommandPrimitive.List className="max-h-80 overflow-y-auto p-2">
          {loading ? (
            <p className="px-2 py-4 text-sm text-muted-foreground" aria-live="polite">
              Søker …
            </p>
          ) : null}
          {!loading && debounced.length >= 2 && hits.length === 0 ? (
            <CommandPrimitive.Empty className="px-2 py-6 text-center text-sm text-muted-foreground">
              Ingen treff for «{debounced}»
            </CommandPrimitive.Empty>
          ) : null}
          {Object.entries(grouped).map(([kind, items]) => (
            <CommandPrimitive.Group
              key={kind}
              heading={KIND_LABELS[kind as MeiliCrossSearchKind] ?? kind}
              className="px-1 py-2 text-xs font-medium text-muted-foreground"
            >
              {items.map((hit) => (
                <CommandPrimitive.Item
                  key={hit.id}
                  value={`${hit.title} ${hit.sourceLabel}`}
                  onSelect={() => onOpenChange(false)}
                  className={cn(
                    'flex cursor-pointer flex-col gap-0.5 rounded-lg px-3 py-2 text-sm',
                    'aria-selected:bg-muted',
                  )}
                >
                  <Link href={hit.href} className="font-medium text-foreground hover:text-brand">
                    {hit.title}
                  </Link>
                  <span className="text-xs text-muted-foreground">{hit.sourceLabel}</span>
                </CommandPrimitive.Item>
              ))}
            </CommandPrimitive.Group>
          ))}
        </CommandPrimitive.List>
        <div className="border-t border-border p-2">
          <Link
            href={fullSearchHref}
            onClick={() => onOpenChange(false)}
            className="flex min-h-11 items-center justify-between rounded-lg px-3 text-sm font-medium text-brand hover:bg-muted/50"
          >
            Åpne full søkeside
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </CommandPrimitive>
    </Dialog>
  );
}

type PublicTverrsokTriggerProps = {
  className?: string;
  variant?: 'landing' | 'default';
};

export function PublicTverrsokTrigger({ className, variant = 'default' }: PublicTverrsokTriggerProps) {
  const [open, setOpen] = useState(false);

  const isLanding = variant === 'landing';

  return (
    <>
      <Button
        type="button"
        variant={isLanding ? 'outline' : 'outline'}
        className={cn(
          'min-h-11 gap-2 text-sm',
          isLanding &&
            'border-[#00205b]/15 bg-white text-[#001433]/80 hover:border-[#00205b]/30 hover:bg-[#00205b]/[0.04]',
          className,
        )}
        onClick={() => setOpen(true)}
        aria-label="Åpne søk"
      >
        <Search className="h-4 w-4 shrink-0" aria-hidden />
        <span className={cn('hidden sm:inline', isLanding ? 'md:inline' : '')}>Søk</span>
        <kbd
          className={cn(
            'hidden rounded border px-1.5 py-0.5 font-mono text-xs lg:inline',
            isLanding ? 'border-[#00205b]/15' : 'border-border',
          )}
        >
          ⌘K
        </kbd>
      </Button>
      <TverrsokCommandPalette open={open} onOpenChange={setOpen} />
    </>
  );
}