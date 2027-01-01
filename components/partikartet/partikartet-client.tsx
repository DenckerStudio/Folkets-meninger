'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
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
} from '@/lib/partikartet/client-query';
import type { PartikartetFilterOptions, PartikartetPayload, PartikartetPairDetail } from '@/lib/partikartet/types';
import { currentPartikartetRead, partikartetMainReadKey, partikartetPairReadKey, partikartetResponseMatchesQuery, validatePartikartetPairDetail, type PartikartetReadState } from '@/lib/partikartet/read-state';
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
  const [mainState,setMainState] = useState<PartikartetReadState<PartikartetPayload> | null>(null);
  const [pairState,setPairState] = useState<PartikartetReadState<PartikartetPairDetail | null> | null>(null);
  const [filterOptions,setFilterOptions] = useState<PartikartetFilterOptions | undefined>(undefined);
  const [mainRetry,setMainRetry] = useState(0);
  const [pairRetry,setPairRetry] = useState(0);

  const mainFilterQuery = useMemo(
    () => partikartetMainFilterQuery(searchParams),
    [searchParams],
  );

  const focusPartyId = searchParams.get('parti')?.trim() || parties[0]?.id || 'A';
  const pairA = searchParams.get('pairA')?.trim() || null;
  const pairB = searchParams.get('pairB')?.trim() || null;
  const sheetOpen = Boolean(pairA && pairB);

  const mainKey = partikartetMainReadKey(mainFilterQuery,mainRetry);
  const pairKey = pairA && pairB ? partikartetPairReadKey(mainFilterQuery,pairA,pairB,pairRetry) : null;
  const currentMain = currentPartikartetRead(mainState,mainKey);
  const currentPair = pairKey ? currentPartikartetRead(pairState,pairKey) : null;
  const data = currentMain.status === 'ready' ? currentMain.data : null;
  const loading = currentMain.status === 'loading';
  const error = currentMain.status === 'error' ? currentMain.message : null;
  const pairDetail = currentPair?.status === 'ready' ? currentPair.data : null;
  const pairLoading = currentPair?.status === 'loading';
  const pairError = currentPair?.status === 'error' ? currentPair.message : null;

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
      setMainState({key:mainKey,status:'loading'});
      try {
        const res = await fetch(partikartetApiUrl(partikartetMainApiSearchParams(mainFilterQuery)), {
          cache:'no-store',signal:controller.signal,
        });
        const json = (await res.json()) as PartikartetPayload & { error?:string };
        if (cancelled || controller.signal.aborted) return;
        if (!res.ok || json.ok !== true) {
          setMainState({key:mainKey,status:'error',message:typeof json.error === 'string' ? json.error : 'Kunne ikke laste partikartet'});
          return;
        }
        if (!partikartetResponseMatchesQuery(json.filters,mainFilterQuery)) {
          setMainState({key:mainKey,status:'error',message:'Svar for valgte filtre kunne ikke bekreftes.'});
          return;
        }
        setFilterOptions(json.filterOptions);
        setMainState({key:mainKey,status:'ready',data:json});
      } catch {
        if (cancelled || controller.signal.aborted) return;
        setMainState({key:mainKey,status:'error',message:'Kunne ikke laste partikartet'});
      }
    }
    void loadMain();
    return () => {cancelled=true;controller.abort();};
  }, [mainFilterQuery,mainKey]);

  useEffect(() => {
    if (!pairKey || !pairA || !pairB) return;
    const key=pairKey;
    const a=pairA;
    const b=pairB;
    const controller=new AbortController();
    let cancelled=false;
    async function loadPair() {
      setPairState({key,status:'loading'});
      try {
        const res=await fetch(partikartetApiUrl(partikartetPairApiSearchParams(mainFilterQuery,a,b)), {
          cache:'no-store',signal:controller.signal,
        });
        const json=(await res.json()) as PartikartetPayload & {error?:string};
        if (cancelled || controller.signal.aborted) return;
        if (!res.ok || json.ok !== true) {
          setPairState({key,status:'error',message:'Kunne ikke hente eksempelvoteringer for valgt par.'});
          return;
        }
        if (!partikartetResponseMatchesQuery(json.filters,mainFilterQuery)) {
          setPairState({key,status:'error',message:'Svar for valgte filtre kunne ikke bekreftes.'});
          return;
        }
        const validated=validatePartikartetPairDetail(json.pairDetail,a,b);
        if (!validated.ok) {
          setPairState({key,status:'error',message:'Svar for valgt partipar kunne ikke bekreftes.'});
          return;
        }
        // Pair responses never overwrite the current matrix, rankings or
        // methodology. The exact pair and filter own only their own details.
        setPairState({key,status:'ready',data:validated.detail});
      } catch {
        if (cancelled || controller.signal.aborted) return;
        setPairState({key,status:'error',message:'Kunne ikke hente eksempelvoteringer for valgt par.'});
      }
    }
    void loadPair();
    return () => {cancelled=true;controller.abort();};
  }, [pairKey,pairA,pairB,mainFilterQuery]);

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
          filterOptions={filterOptions}
          disabled={loading}
          onChange={(patch) => syncParams(patch)}
        />
        {data ? <p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground" aria-label="Datagrunnlag for valgte filtre">
          <span>{data.filtersLabel.period}</span>{data.filters.sessionId ? <span>· Sesjon {data.filters.sessionId}</span> : null}{data.filters.committee ? <span>· {data.filters.committee}</span> : null}{data.filters.topic ? <span>· {data.filters.topic}</span> : null}
        </p> : null}
        {data?.methodology ? (
          <p className="text-sm text-muted-foreground">{data.methodology}</p>
        ) : null}
      </SurfaceCard>

      {loading ? (
        <div role="status" className="flex min-h-40 items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden />
          <span>Henter voteringer fra Stortinget …</span>
        </div>
      ) : null}

      {error ? (
        <EmptyState tone="error" title="Kunne ikke laste partikartet" description={error}
          action={<button type="button" onClick={() => setMainRetry(n=>n+1)} className="inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-4 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Prøv igjen</button>} />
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
        error={pairError}
        onRetry={() => setPairRetry(n=>n+1)}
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