'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, Network } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/empty-state';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { PartikartetAllianserSection } from '@/components/partikartet/partikartet-allianser-section';
import { PartikartetEnighetskart } from '@/components/partikartet/partikartet-enighetskart';
import { PartikartetFiltersBar } from '@/components/partikartet/partikartet-filters-bar';
import { PartikartetPairSheet } from '@/components/partikartet/partikartet-pair-sheet';
import {
  partikartetApiUrl,
  partikartetMainApiSearchParams,
  partikartetMainFilterQuery,
  partikartetPairApiSearchParams,
  partikartetPairDetailMatchesSelection,
} from '@/lib/partikartet/client-query';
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

export function PartikartetClient({ parties }: PartikartetClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [data, setData] = useState<PartikartetPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [pairLoading, setPairLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mainFilterQuery = useMemo(
    () => partikartetMainFilterQuery(searchParams),
    [searchParams],
  );

  const focusPartyId = searchParams.get('parti')?.trim() || parties[0]?.id || 'A';
  const pairA = searchParams.get('pairA')?.trim() || null;
  const pairB = searchParams.get('pairB')?.trim() || null;
  const sheetOpen = Boolean(pairA && pairB);

  const sheetContextRef = useRef({ sheetOpen, pairA, pairB });
  sheetContextRef.current = { sheetOpen, pairA, pairB };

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

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function loadMain() {
      setLoading(true);
      setError(null);
      const params = partikartetMainApiSearchParams(mainFilterQuery);
      try {
        const res = await fetch(partikartetApiUrl(params), {
          cache: 'no-store',
          signal: controller.signal,
        });
        const json = (await res.json()) as PartikartetPayload & { error?: string };
        if (cancelled) return;
        if (!res.ok) {
          setError(json.error ?? 'Kunne ikke laste partikartet');
          setData(null);
          return;
        }
        setData((prev) => {
          const { sheetOpen: open, pairA: a, pairB: b } = sheetContextRef.current;
          if (
            open &&
            a &&
            b &&
            prev?.pairDetail &&
            !json.pairDetail &&
            partikartetPairDetailMatchesSelection(prev.pairDetail, a, b)
          ) {
            return { ...json, pairDetail: prev.pairDetail };
          }
          return json;
        });
      } catch (err) {
        if (cancelled || controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError('Kunne ikke laste partikartet');
        setData(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadMain();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [mainFilterQuery]);

  const pairDetail = data?.pairDetail;

  useEffect(() => {
    if (!sheetOpen || !pairA || !pairB) return;

    const selectedA = pairA;
    const selectedB = pairB;
    const controller = new AbortController();
    let cancelled = false;

    async function loadPair() {
      setPairLoading(true);
      const params = partikartetPairApiSearchParams(mainFilterQuery, selectedA, selectedB);
      try {
        const res = await fetch(partikartetApiUrl(params), {
          cache: 'no-store',
          signal: controller.signal,
        });
        const json = (await res.json()) as PartikartetPayload;
        if (!cancelled && !controller.signal.aborted && json.ok) {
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
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      } finally {
        if (!cancelled) setPairLoading(false);
      }
    }
    void loadPair();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [sheetOpen, pairA, pairB, mainFilterQuery]);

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