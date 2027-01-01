'use client';

import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/empty-state';
import { PARTY_LABELS } from '@/lib/stortinget-votering-rag';
import { PartyLogo } from '@/components/politikere/party-logo';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import type { PartikartetPairDetail } from '@/lib/partikartet/types';
import { SAMMENLIGN_MIN_COMPARABLE_PERCENT } from '@/lib/sammenlign/agreement';
import { validPartikartetPairStats } from '@/lib/partikartet/read-state';
import type { PartyPairCell } from '@/lib/partikartet/party-pair-agreement';
import { routes } from '@/lib/routes';

type PartikartetPairSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  partyA: string | null;
  partyB: string | null;
  partyNameA: string;
  partyNameB: string;
  cell: PartyPairCell | null;
  detail: PartikartetPairDetail | null | undefined;
  loading: boolean;
  error?:string | null;
  onRetry?:()=>void;
};

function formatVote(vote: 'for' | 'mot'): string {
  return vote === 'for' ? 'For' : 'Mot';
}

function formatDate(iso: string | null): string {
  if (!iso) return 'Ukjent dato';
  try {
    return new Intl.DateTimeFormat('nb-NO', {
      dateStyle: 'medium',
      timeZone: 'Europe/Oslo',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function ExampleList({
  title,
  examples,
}: {
  title: string;
  examples: PartikartetPairDetail['agreedExamples'];
}) {
  if (examples.length === 0) {
    return (
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">Ingen eksempler i valgt utvalg.</p>
      </div>
    );
  }

  return (
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="mt-2 space-y-3">
        {examples.map((ex) => (
          <li key={`${ex.issueId}-${ex.voteringId}`} className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">{formatDate(ex.votedAtIso)}</p>
            <Link
              href={routes.sak(ex.issueId)}
              className="mt-1 block min-h-11 text-sm font-medium text-brand hover:underline"
            >
              {ex.sakTitle}
            </Link>
            <p className="mt-1 text-xs text-muted-foreground">{ex.voteringTema}</p>
            <p className="mt-2 text-xs">
              {PARTY_LABELS[ex.partyA] ?? ex.partyA}: {formatVote(ex.voteA)} · {PARTY_LABELS[ex.partyB] ?? ex.partyB}: {formatVote(ex.voteB)}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PartikartetPairSheet({
  open,
  onOpenChange,
  partyA,
  partyB,
  partyNameA,
  partyNameB,
  cell,
  detail,
  loading,
  error,
  onRetry,
}: PartikartetPairSheetProps) {
  const currentDetail = loading || error ? null : detail;
  const stats = currentDetail?.stats ?? cell;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto rounded-t-2xl">
        <SheetHeader>
          <SheetTitle className="flex flex-wrap items-center gap-2 text-left">
            <PartyLogo partyName={partyNameA} decorative className="h-7 w-7" />
            <PartyLogo partyName={partyNameB} decorative className="h-7 w-7" />
            <span className="text-base font-normal text-muted-foreground">
              {partyNameA} og {partyNameB}
            </span>
          </SheetTitle>
          <SheetDescription>
            <PairSheetStats stats={stats} loading={loading} />
          </SheetDescription>
        </SheetHeader>

        <PartikartetPairEvidence detail={currentDetail} loading={loading} error={error} onRetry={onRetry} />
      </SheetContent>
    </Sheet>
  );
}

export function PartikartetPairEvidence({ detail, loading, error, onRetry }: {
  detail:PartikartetPairDetail | null | undefined; loading:boolean; error?:string | null; onRetry?:()=>void;
}) {
  if (loading) return <div role="status" className="flex items-center gap-2 py-6 text-muted-foreground"><Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /><span className="text-sm">Henter eksempelvoteringer …</span></div>;
  if (error) return <EmptyState compact tone="error" title="Kunne ikke laste eksempelvoteringer" description={error}
    action={onRetry ? <button type="button" onClick={onRetry} className="inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-4 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Prøv igjen</button> : undefined} />;
  if (!detail) return <EmptyState compact title="Ingen detaljer tilgjengelig" description="Velg et annet partipar eller endre filtrene." />;
  return (
    <div className="mt-4 grid gap-5 pb-6 md:grid-cols-2" data-testid="partikartet-pair-detail">
      {detail.agreedExamples.length === 0 && detail.disagreedExamples.length === 0 ? (
        <EmptyState compact className="md:col-span-2" title="Ingen eksempelvoteringer" description="Ingen eksempler ble funnet for dette paret i valgt utvalg." />
      ) : <>
        <ExampleList title="Stemte likt" examples={detail.agreedExamples} />
        <ExampleList title="Stemte ulikt" examples={detail.disagreedExamples} />
      </>}
    </div>
  );
}

export function PairSheetStats({ stats, loading=false }: {
  stats: PartyPairCell | null | undefined;
  loading?:boolean;
}) {
  if (!validPartikartetPairStats(stats)) {
    return <span>{loading ? 'Henter tall for valgt partipar …' : 'Sammenligningstall ikke tilgjengelig.'}</span>;
  }
  return (
    <span>
      {stats.agreementPercent != null ? (
        <>
          <span className="text-2xl font-semibold text-foreground">{stats.agreementPercent}%</span> enighet i{' '}
          {stats.comparable} felles voteringer ({stats.agree} ganger likt).
        </>
      ) : (
        <>For få felles voteringer ({stats.comparable}; minst {SAMMENLIGN_MIN_COMPARABLE_PERCENT} for å vise prosent).</>
      )}
    </span>
  );
}
