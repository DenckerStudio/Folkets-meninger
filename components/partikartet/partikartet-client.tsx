'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, Network } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/empty-state';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { PartyLogo } from '@/components/politikere/party-logo';
import { PartikartetAllianserSection } from '@/components/partikartet/partikartet-allianser-section';
import { PartikartetEnighetskart } from '@/components/partikartet/partikartet-enighetskart';
import { PartikartetFiltersBar } from '@/components/partikartet/partikartet-filters-bar';
import { PartikartetPairSheet } from '@/components/partikartet/partikartet-pair-sheet';
import type { PartikartetPayload } from '@/lib/partikartet/types';
import { canonicalPairKey } from '@/lib/partikartet/party-pair-agreement';
import { PARTY_LABELS } from '@/lib/stortinget-votering-rag';
import { formatComparableVoteringerIntroNb } from '@/lib/partikartet/copy';
import { routes } from '@/lib/routes';
export type PartikartetPartyOption = {
  id: string;
  name: string;
};

type PartikartetClientProps = {
  parties: PartikartetPartyOption[];
};

function buildApiUrl(searchParams: URLSearchParams): string {
  const qs = searchParams.toString();
  return qs
    ? `/api/dashboard/partikartet?${qs}`
    : '/api/dashboard/partikartet?period=current_session';
}

export function PartikartetClient({ parties }: PartikartetClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [data, setData] = useState<PartikartetPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [pairLoading, setPairLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const focusPartyId = searchParams.get('parti')?.trim() || parties[0]?.id || 'A';
  const pairA = searchParams.get('pairA')?.trim() || null;
  const pairB = searchParams.get('pairB')?.trim() || null;

  const syncParams = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(patch)) {
        if (value == null || value === '') next.delete(key);
        else next.set(key, value);
      }
      router.replace(`${routes.partikartet}?${next.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

  const loadMain = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams(searchParams.toString());
    params.delete('pairA');
    params.delete('pairB');
    try {
      const res = await fetch(buildApiUrl(params), { cache: 'no-store' });
      const json = (await res.json()) as PartikartetPayload & { error?: string };
      if (!res.ok) {
        setError(json.error ?? 'Kunne ikke laste partikartet');
        setData(null);
        return;
      }
      setData(json);
    } catch {
      setError('Kunne ikke laste partikartet');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [searchParams]);

  useEffect(() => {
    void loadMain();
  }, [loadMain]);

  const pairDetail = data?.pairDetail;
  const sheetOpen = Boolean(pairA && pairB);

  useEffect(() => {
    if (!sheetOpen || !pairA || !pairB) return;

    let cancelled = false;
    async function loadPair() {
      setPairLoading(true);
      const params = new URLSearchParams(searchParams.toString());
      params.set('pairA', pairA!);
      params.set('pairB', pairB!);
      try {
        const res = await fetch(buildApiUrl(params), { cache: 'no-store' });
        const json = (await res.json()) as PartikartetPayload;
        if (!cancelled && json.ok) {
          setData((prev) =>
            prev
              ? {
                  ...prev,
                  matrix: json.matrix,
                  rankingsByParty: json.rankingsByParty,
                  crossBlocSurprises: json.crossBlocSurprises,
                  comparableVoteringer: json.comparableVoteringer,
                  voteringsEvaluated: json.voteringsEvaluated,
                  pairDetail: json.pairDetail,
                }
              : json,
          );
        }
      } finally {
        if (!cancelled) setPairLoading(false);
      }
    }
    void loadPair();
    return () => {
      cancelled = true;
    };
  }, [sheetOpen, pairA, pairB, searchParams]);

  const matrixCell = useMemo(() => {
    if (!data || !pairA || !pairB) return null;
    const key = canonicalPairKey(pairA, pairB);
    return data.matrix[key] ?? null;
  }, [data, pairA, pairB]);

  const partyName = (id: string) => PARTY_LABELS[id] ?? id;

  return (
    <div className="space-y-8" data-testid="partikartet-root">
      <SurfaceCard className="space-y-4 p-4 sm:p-6">
        <PartikartetIntro />
        <PartikartetFiltersBar
          filterOptions={data?.filterOptions}
          disabled={loading}
          onChange={(patch) => syncParams(patch)}
        />
        {data?.methodology ? (
          <p className="text-sm text-muted-foreground">{data.methodology}</p>
        ) : null}
      </SurfaceCard>

      {loading ? (
        <div className="flex min-h-40 items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" aria-hidden />
          <span>Henter voteringer fra Stortinget …</span>
        </div>
      ) : null}

      {error ? (
        <EmptyState title="Noe gikk galt" description={error} />
      ) : null}

      {!loading && !error && data?.empty ? (
        <EmptyState
          title="For få voteringer"
          description={data.emptyMessage ?? 'Prøv et bredere filter.'}
        />
      ) : null}

      {!loading && !error && data && !data.empty ? (
        <>
          <section aria-labelledby="partikartet-enighet-heading" className="space-y-4">
            <div>
              <h2 id="partikartet-enighet-heading" className="text-lg font-semibold">
                Enighetskart
              </h2>
              <p className="text-sm text-muted-foreground">
                Andel felles voteringer der partiene stemte likt (for-for eller mot-mot).{' '}
                {formatComparableVoteringerIntroNb(data.comparableVoteringer, data.issuesScanned)}
              </p>
            </div>
            <PartikartetEnighetskart
              partyIds={data.partyIds}
              matrix={data.matrix}
              selectedA={pairA}
              selectedB={pairB}
              onSelectPair={(a, b) => {
                if (a === b) return;
                syncParams({ pairA: a, pairB: b });
              }}
            />
          </section>

          <PartikartetAllianserSection
            partyIds={data.partyIds}
            rankingsByParty={data.rankingsByParty}
            crossBlocSurprises={data.crossBlocSurprises}
            focusPartyId={focusPartyId}
            onFocusParty={(id) => syncParams({ parti: id, pairA: null, pairB: null })}
            onOpenPair={(a, b) => syncParams({ pairA: a, pairB: b, parti: a })}
          />
        </>
      ) : null}

      <PartikartetPairSheet
        open={sheetOpen}
        onOpenChange={(open) => {
          if (!open) syncParams({ pairA: null, pairB: null });
        }}
        partyA={pairA}
        partyB={pairB}
        partyNameA={pairA ? partyName(pairA) : ''}
        partyNameB={pairB ? partyName(pairB) : ''}
        cell={matrixCell}
        detail={pairDetail}
        loading={pairLoading}
      />
    </div>
  );
}

function PartikartetIntro() {
  return (
    <div className="flex gap-3">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted">
        <Network className="size-5 text-brand" aria-hidden />
      </span>
      <div>
        <p className="font-medium">Partikartet</p>
        <p className="text-sm text-muted-foreground">
          Se hvor ofte partiene stemmer likt på tvers av saker — med filtre på sesjon, komité og tema.
        </p>
      </div>
    </div>
  );
}