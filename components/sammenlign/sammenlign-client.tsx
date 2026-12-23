'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, GitCompare, Loader2, Search } from 'lucide-react';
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
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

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
    setData(null);
    setFetchError(null);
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

  const runComparison = useCallback(async (compareMode: 'partier' | 'politikere', ids: string[]) => {
    if (ids.length < 2) return;

    setLoading(true);
    setFetchError(null);

    const params = new URLSearchParams({
      mode: compareMode,
      ids: ids.join(','),
    });

    try {
      const res = await fetch(`/api/dashboard/sammenlign?${params.toString()}`, {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const json = (await res.json()) as ApiResponse;
      if (!res.ok) {
        setData(null);
        setFetchError(json.error ?? 'Kunne ikke laste sammenligning');
        return;
      }
      setData(json);
    } catch {
      setData(null);
      setFetchError('Kunne ikke laste sammenligning');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedIds.length < 2) return;
    void runComparison(mode, selectedIds);
  }, [mode, selectedIds, runComparison]);

  const agreement = data?.agreement;

  return (
    <div className="space-y-8" data-testid="sammenlign-root">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={cn(
            'min-h-11 rounded-xl border px-4 py-2 text-sm font-medium',
            mode === 'partier'
              ? 'border-brand bg-brand/10 text-brand'
              : 'border-border bg-card text-foreground',
          )}
          onClick={() => switchMode('partier')}
        >
          Partier
        </button>
        <button
          type="button"
          className={cn(
            'min-h-11 rounded-xl border px-4 py-2 text-sm font-medium',
            mode === 'politikere'
              ? 'border-brand bg-brand/10 text-brand'
              : 'border-border bg-card text-foreground',
          )}
          onClick={() => switchMode('politikere')}
        >
          Politikere
        </button>
      </div>

      <SurfaceCard className="space-y-4" padded>
        <p className="text-sm text-muted-foreground">
          Velg {SAMMENLIGN_MAX_ENTITIES === 3 ? '2–3' : '2'} {mode === 'partier' ? 'partier' : 'politikere'}.
          Lenken oppdateres slik at du kan dele sammenligningen.
        </p>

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
                value={politikerQuery}
                onChange={(e) => setPolitikerQuery(e.target.value)}
                placeholder="Søk på navn, parti eller fylke"
                className="block min-h-11 w-full rounded-xl border border-border bg-card py-2 pr-3 pl-9 text-sm focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
              />
            </div>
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
                      onClick={() => toggleId(rep.id)}
                      className={cn(
                        'flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm disabled:opacity-50',
                        active ? 'bg-brand/10 text-brand' : 'hover:bg-muted/50',
                      )}
                    >
                      <span className="font-medium text-foreground">{rep.name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">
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

      {loading ? (
        <div className="flex min-h-24 items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
          Henter voteringer …
        </div>
      ) : null}

      {fetchError ? (
        <EmptyState title="Kunne ikke laste" description={fetchError} />
      ) : null}

      {data?.entities && data.entities.length > 0 ? (
        <div className="space-y-6">
          <SurfaceCard className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between" padded>
            <div className="flex items-center gap-2 text-foreground">
              <GitCompare className="h-5 w-5 text-brand" aria-hidden />
              <span className="font-semibold">Enighet i felles voteringer</span>
            </div>
            <div className="text-sm text-muted-foreground">
              {agreement?.agreementPercent !== null && agreement?.agreementPercent !== undefined ? (
                <span className="text-2xl font-bold text-foreground">{agreement.agreementPercent} %</span>
              ) : (
                <span>
                  For få felles voteringer (trenger minst {SAMMENLIGN_MIN_COMPARABLE_PERCENT}) —{' '}
                  {agreement?.comparable ?? 0} funnet
                </span>
              )}
              {agreement && agreement.comparable > 0 ? (
                <span className="mt-1 block text-xs">
                  {agreement.agree} av {agreement.comparable} voteringer med samme stemme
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
              <h2 className="text-lg font-semibold text-foreground">Mest uenige</h2>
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