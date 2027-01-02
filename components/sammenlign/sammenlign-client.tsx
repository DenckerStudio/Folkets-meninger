'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, GitCompare, Loader2, Search } from 'lucide-react';
import { sectionTabsRowClassName, sectionTabTriggerClassName } from '@/components/dashboard/section-tabs';
import { EmptyState } from '@/components/dashboard/empty-state';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { PartyLogo } from '@/components/politikere/party-logo';
import { SAMMENLIGN_MIN_COMPARABLE_PERCENT } from '@/lib/sammenlign/agreement';
import { SAMMENLIGN_MAX_ENTITIES } from '@/lib/sammenlign/validation';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

export type SammenlignPartyOption = {
  id: string;
  name: string;
};

export type SammenlignPolitikerOption = {
  id: string;
  name: string;
  partyName: string;
  fylke: string;
};

type ApiResponse = {
  ok?: boolean;
  error?: string;
  mode?: 'partier' | 'politikere';
  agreement?: {
    comparable: number;
    agree: number;
    agreementPercent: number | null;
  };
  entities?: Array<{
    kind: 'parti' | 'politiker';
    id: string;
    name: string;
    partyId?: string;
    partyName?: string;
    fylke?: string;
    stats: Record<string, number>;
  }>;
  disagreements?: Array<{
    issueId: string;
    sakTitle: string;
    voteringTema: string;
    votes: Array<{ label: string; vote: 'for' | 'mot' }>;
  }>;
  recentAgreements?: Array<{
    issueId: string;
    sakTitle: string;
    voteringTema: string;
  }>;
  issuesScanned?: number;
};

type SammenlignClientProps = {
  parties: SammenlignPartyOption[];
  politikere: SammenlignPolitikerOption[];
};

function voteLabel(vote: 'for' | 'mot'): string {
  return vote === 'for' ? 'For' : 'Mot';
}

export function SammenlignClient({ parties, politikere }: SammenlignClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get('mode') === 'politikere' ? 'politikere' : 'partier';
  const initialIds =
    searchParams
      .get('ids')
      ?.split(',')
      .map((part) => part.trim())
      .filter(Boolean) ?? [];

  const [mode, setMode] = useState<'partier' | 'politikere'>(initialMode);
  const [selectedIds, setSelectedIds] = useState<string[]>(initialIds);
  const [politikerQuery, setPolitikerQuery] = useState('');
  const [response, setResponse] = useState<{ key: string; data: ApiResponse } | null>(null);
  const comparisonKey = JSON.stringify([mode, selectedIds]);
  const data = response?.key === comparisonKey ? response.data : null;
  const [loading, setLoading] = useState(false);
  const [errorState, setErrorState] = useState<{ key: string; message: string } | null>(null);
  const fetchError = errorState?.key === comparisonKey ? errorState.message : null;
  const [retryNonce, setRetryNonce] = useState(0);

  const syncUrl = useCallback(
    (nextMode: 'partier' | 'politikere', ids: string[]) => {
      const params = new URLSearchParams();
      params.set('mode', nextMode);
      if (ids.length > 0) params.set('ids', ids.join(','));
      router.replace(`${routes.sammenlign}?${params.toString()}`, { scroll: false });
    },
    [router],
  );

  const clearComparison = () => {
    setResponse(null);
    setErrorState(null);
    setLoading(false);
  };

  const toggleId = (id: string) => {
    setSelectedIds((current) => {
      if (current.includes(id)) {
        const next = current.filter((value) => value !== id);
        syncUrl(mode, next);
        if (next.length < 2) clearComparison();
        return next;
      }
      if (current.length >= SAMMENLIGN_MAX_ENTITIES) return current;
      const next = [...current, id];
      syncUrl(mode, next);
      return next;
    });
  };

  const switchMode = (nextMode: 'partier' | 'politikere') => {
    if (mode === nextMode) return;
    setMode(nextMode);
    setSelectedIds([]);
    clearComparison();
    syncUrl(nextMode, []);
  };

  const filteredPolitikere = useMemo(() => {
    const q = politikerQuery.trim().toLowerCase();
    if (!q) return politikere;
    return politikere.filter(
      (rep) =>
        rep.name.toLowerCase().includes(q) ||
        rep.partyName.toLowerCase().includes(q) ||
        rep.fylke.toLowerCase().includes(q),
    );
  }, [politikerQuery, politikere]);

  const runComparison = useCallback(async (compareMode: 'partier' | 'politikere', ids: string[], signal: AbortSignal) => {
    if (ids.length < 2) return;

    const key = JSON.stringify([compareMode, ids]);
    setLoading(true);
    setResponse(null);
    setErrorState(null);

    const params = new URLSearchParams({
      mode: compareMode,
      ids: ids.join(','),
    });

    try {
      const res = await fetch(`/api/dashboard/sammenlign?${params.toString()}`, {
        credentials: 'same-origin',
        cache: 'no-store',
        signal,
      });
      const json = (await res.json()) as ApiResponse;
      if (signal.aborted) return;
      if (!res.ok || json.ok === false) {
        setResponse(null);
        setErrorState({ key, message: json.error ?? 'Kunne ikke laste sammenligning' });
        return;
      }
      setResponse({ key, data: json });
    } catch {
      if (signal.aborted) return;
      setResponse(null);
      setErrorState({ key, message: 'Kunne ikke laste sammenligning' });
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedIds.length < 2) return;
    const controller = new AbortController();
    void runComparison(mode, selectedIds, controller.signal);
    return () => controller.abort();
  }, [mode, selectedIds, runComparison, retryNonce]);

  const agreement = data?.agreement;

  return (
    <div className="space-y-5" data-testid="sammenlign-root">
      <div role="group" aria-label="Sammenlign type" className={cn(sectionTabsRowClassName, 'border-b border-border')}>
        <button
          type="button"
          className={sectionTabTriggerClassName(mode === 'partier')}
          aria-pressed={mode === 'partier'}
          onClick={() => switchMode('partier')}
        >
          Partier
        </button>
        <button
          type="button"
          className={sectionTabTriggerClassName(mode === 'politikere')}
          aria-pressed={mode === 'politikere'}
          onClick={() => switchMode('politikere')}
        >
          Politikere
        </button>
      </div>

      <SurfaceCard className="space-y-3 p-4 sm:p-5" padded={false}>
        <p className="text-sm text-muted-foreground">
          Velg {SAMMENLIGN_MAX_ENTITIES === 3 ? '2–3' : '2'} {mode === 'partier' ? 'partier' : 'politikere'}.
          Lenken oppdateres slik at du kan dele sammenligningen.
        </p>
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="font-medium text-foreground" aria-live="polite">{selectedIds.length} av {SAMMENLIGN_MAX_ENTITIES} valgt</span>
          {selectedIds.length > 0 ? <button type="button" onClick={() => { setSelectedIds([]); clearComparison(); syncUrl(mode, []); }} className="min-h-11 rounded-lg px-3 font-medium text-brand hover:bg-muted">Nullstill</button> : null}
        </div>

        {mode === 'partier' ? (
          <div className="flex flex-wrap gap-2">
            {parties.map((party) => {
              const active = selectedIds.includes(party.id);
              const disabled = !active && selectedIds.length >= SAMMENLIGN_MAX_ENTITIES;
              return (
                <button
                  key={party.id}
                  type="button"
                  data-testid={`sammenlign-parti-${party.id}`}
                  disabled={disabled}
                  aria-pressed={active}
                  onClick={() => toggleId(party.id)}
                  className={cn(
                    'inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium disabled:opacity-50',
                    active
                      ? 'border-brand bg-brand/10 text-brand'
                      : 'border-border bg-card text-foreground hover:border-brand/40',
                  )}
                >
                  <PartyLogo partyName={party.name} decorative className="h-6 w-6 shrink-0" />
                  <span className="min-w-0 break-words">{party.name}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                aria-label="Søk etter politikere"
                value={politikerQuery}
                onChange={(e) => setPolitikerQuery(e.target.value)}
                placeholder="Søk på navn, parti eller fylke"
                className="block min-h-11 w-full rounded-xl border border-border bg-card py-2 pr-3 pl-9 text-sm focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
              />
            </div>
            {filteredPolitikere.length === 0 ? <p role="status" className="text-sm text-muted-foreground">Ingen politikere matcher søket.</p> : null}
            <ul className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-border p-2">
              {filteredPolitikere.slice(0, 80).map((rep) => {
                const active = selectedIds.includes(rep.id);
                const disabled = !active && selectedIds.length >= SAMMENLIGN_MAX_ENTITIES;
                return (
                  <li key={rep.id}>
                    <button
                      type="button"
                      data-testid={`sammenlign-politiker-${rep.id}`}
                      disabled={disabled}
                      aria-pressed={active}
                      onClick={() => toggleId(rep.id)}
                      className={cn(
                        'flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm disabled:opacity-50',
                        active ? 'bg-brand/10 text-brand' : 'hover:bg-muted/50',
                      )}
                    >
                      <span className="font-medium text-foreground">{rep.name}</span>
                      <span className="min-w-0 break-words text-right text-xs text-muted-foreground">
                        {rep.partyName} · {rep.fylke}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </SurfaceCard>

      {selectedIds.length < 2 ? (
        <EmptyState
          title="Velg minst to for å sammenligne"
          description="Når du har valgt nok partier eller politikere, henter vi Stortingets voteringer og regner ut enighet."
        />
      ) : null}

      {selectedIds.length >= 2 && (loading || (!data && !fetchError)) ? (
        <div role="status" className="flex min-h-24 items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 motion-safe:animate-spin" aria-hidden />
          Henter voteringer …
        </div>
      ) : null}

      {fetchError ? (
        <EmptyState tone="error" title="Kunne ikke laste" description={fetchError} action={<button type="button" onClick={() => setRetryNonce(n => n + 1)} className="min-h-11 rounded-lg bg-card border border-border px-4 text-sm font-medium">Prøv igjen</button>} />
      ) : null}

      {data && (!data.entities || data.entities.length === 0) ? <EmptyState compact title="Ingen sammenligningsdata" description="Det finnes ingen tilgjengelige resultater for dette utvalget." /> : null}
      {!loading && data?.entities && data.entities.length > 0 ? (
        <div className="space-y-6">
          <SurfaceCard className="space-y-3 p-4 sm:p-5" padded={false}>
            <div className="flex items-center gap-2 text-foreground">
              <GitCompare className="h-5 w-5 text-brand" aria-hidden />
              <span className="font-semibold">Enighet i felles voteringer</span>
            </div>
            <div className="text-sm text-muted-foreground">
              {agreement?.agreementPercent !== null && agreement?.agreementPercent !== undefined ? (
                <div className="space-y-2"><span className="text-3xl font-semibold tabular-nums text-foreground">{agreement.agreementPercent} %</span><div aria-hidden="true" className="h-2 rounded-full bg-muted overflow-hidden"><div className="h-full bg-brand" style={{ width: `${agreement.agreementPercent}%` }} /></div></div>
              ) : (
                <span>
                  For få felles voteringer (trenger minst {SAMMENLIGN_MIN_COMPARABLE_PERCENT}) —{' '}
                  {agreement?.comparable ?? 0} funnet
                </span>
              )}
              {agreement && agreement.comparable > 0 ? (
                <span className="mt-1 block text-xs">
                  {agreement.agree} av {agreement.comparable} sammenlignbare voteringer med samme stemme
                </span>
              ) : null}
            </div>
          </SurfaceCard>

          <div
            className={cn(
              'grid gap-4',
              data.entities.length === 2 && 'md:grid-cols-2',
              data.entities.length >= 3 && 'md:grid-cols-2 xl:grid-cols-3',
            )}
          >
            {data.entities.map((entity) => (
              <SurfaceCard key={entity.id} className="min-w-0 space-y-3" padded>
                <div>
                  <h3 className="text-lg font-semibold text-foreground">{entity.name}</h3>
                  {entity.kind === 'politiker' ? (
                    <p className="text-sm text-muted-foreground">
                      {entity.partyName} · {entity.fylke}
                    </p>
                  ) : null}
                </div>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  {entity.kind === 'parti' ? (
                    <>
                      <div>
                        <dt className="text-muted-foreground">Voteringer med partilinje</dt>
                        <dd className="font-medium text-foreground">
                          {entity.stats.voteringerMedPartilinje ?? 0}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">For / mot / ikke til stede</dt>
                        <dd className="font-medium text-foreground">
                          {entity.stats.for ?? 0} / {entity.stats.mot ?? 0} /{' '}
                          {entity.stats.ikke_tilstede ?? 0}
                        </dd>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <dt className="text-muted-foreground">Voteringer (utvalg)</dt>
                        <dd className="font-medium text-foreground">{entity.stats.voteringer ?? 0}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Skriftlige spørsmål</dt>
                        <dd className="font-medium text-foreground">
                          {entity.stats.sporsmalSesjon ?? 0}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Saker (rolle)</dt>
                        <dd className="font-medium text-foreground">{entity.stats.saker ?? 0}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">For / mot / ikke til stede</dt>
                        <dd className="font-medium text-foreground">
                          {entity.stats.for ?? 0} / {entity.stats.mot ?? 0} /{' '}
                          {entity.stats.ikke_tilstede ?? 0}
                        </dd>
                      </div>
                    </>
                  )}
                </dl>
                {entity.kind === 'politiker' ? (
                  <Link
                    href={routes.politiker(entity.id)}
                    className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand"
                  >
                    Åpne profil
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : null}
              </SurfaceCard>
            ))}
          </div>

          {data.disagreements && data.disagreements.length > 0 ? (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-foreground">Eksempler på ulike stemmer</h2>
              <ul className="space-y-2">
                {data.disagreements.map((row) => (
                  <li key={`${row.issueId}-${row.voteringTema}`}>
                    <Link
                      href={routes.sak(row.issueId)}
                      className="block min-h-11 rounded-xl border border-border bg-card p-3 transition-colors hover:border-brand/40"
                    >
                      <p className="font-medium text-foreground">{row.sakTitle}</p>
                      <p className="text-sm text-muted-foreground">{row.voteringTema}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {row.votes.map((v) => `${v.label}: ${voteLabel(v.vote)}`).join(' · ')}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {data.recentAgreements && data.recentAgreements.length > 0 ? (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-foreground">Nylige felles voteringer</h2>
              <ul className="space-y-2">
                {data.recentAgreements.map((row) => (
                  <li key={`agree-${row.issueId}-${row.voteringTema}`}>
                    <Link
                      href={routes.sak(row.issueId)}
                      className="block min-h-11 rounded-xl border border-border bg-card p-3 transition-colors hover:border-brand/40"
                    >
                      <p className="font-medium text-foreground">{row.sakTitle}</p>
                      <p className="text-sm text-muted-foreground">{row.voteringTema}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {data.issuesScanned !== undefined && data.issuesScanned > 0 ? (
            <p className="text-xs text-muted-foreground">
              Basert på voteringer fra et utvalg av {data.issuesScanned} saker i databasen og Stortingets
              åpne API. Tall oppdateres når nye voteringer synces.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}