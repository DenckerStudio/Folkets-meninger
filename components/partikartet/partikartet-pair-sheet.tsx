'use client';

import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { PartyLogo } from '@/components/politikere/party-logo';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import type { PartikartetPairDetail } from '@/lib/partikartet/types';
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
              {formatVote(ex.voteA)} / {formatVote(ex.voteB)}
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
}: PartikartetPairSheetProps) {
  const stats = detail?.stats ?? cell;
  const percent = stats?.agreementPercent;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto rounded-t-2xl">
        <SheetHeader>
          <SheetTitle className="flex flex-wrap items-center gap-2 text-left">
            <PartyLogo partyName={partyNameA} decorative className="h-7 w-7" />
            <span className="text-muted-foreground">og</span>
            <PartyLogo partyName={partyNameB} decorative className="h-7 w-7" />
            <span className="text-base font-normal text-muted-foreground">
              {partyNameA} og {partyNameB}
            </span>
          </SheetTitle>
          <SheetDescription>
            <PairSheetStats stats={stats} percent={percent} />
          </SheetDescription>
        </SheetHeader>

        {loading ? (
          <div className="flex items-center gap-2 py-6 text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            <span className="text-sm">Henter eksempelvoteringer …</span>
          </div>
        ) : null}

        {!loading && detail ? (
          <div
            className="mt-6 grid gap-8 pb-8 md:grid-cols-2"
            data-testid="partikartet-pair-detail"
          >
            <ExampleList title="Stemte likt" examples={detail.agreedExamples} />
            <ExampleList title="Stemte ulikt" examples={detail.disagreedExamples} />
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function PairSheetStats({
  stats,
  percent,
}: {
  stats: PartyPairCell | null | undefined;
  percent: number | null | undefined;
}) {
  return (
    <p>
      {percent != null ? (
        <>
          <span className="text-2xl font-semibold text-foreground">{percent}%</span> enighet i{' '}
          {stats?.comparable ?? 0} felles voteringer ({stats?.agree ?? 0} ganger likt).
        </>
      ) : (
        <>For få felles voteringer til å vise prosent (minst 3).</>
      )}
    </p>
  );
}