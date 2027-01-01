import React from 'react';
import Link from 'next/link';
import { routes } from '@/lib/routes';
import type { OpinionInnspillHearingLink } from '@/lib/innspill/types';

type Hearing = Pick<OpinionInnspillHearingLink, 'id' | 'title' | 'deadlineLabel' | 'deadlineAt' | 'open'>;

export function OpinionHearingParticipation({ hearing }: { hearing: Hearing | null }) {
  const confirmedOpen = Boolean(hearing?.open && hearing.deadlineAt);
  return (
    <div className="mt-3 space-y-1 rounded-xl border border-border bg-muted/30 p-3">
      <p className="text-sm font-medium text-foreground">Offisiell høring</p>
      <p className="text-sm text-muted-foreground">
        Støtte på Folkets Meninger er ikke en offisiell innsending til Stortinget.
      </p>
      {hearing ? (
        <>
          <p className="text-sm text-muted-foreground">
            Høring: {hearing.title}{hearing.deadlineLabel ? ` · ${hearing.deadlineLabel}` : ''}
          </p>
          {confirmedOpen ? (
            <>
              <Link
                href={routes.horing(hearing.id)}
                className="inline-flex min-h-11 items-center rounded-lg border border-border px-3 text-sm font-medium text-foreground hover:border-brand/40"
              >
                Se høringen og veien til offisielt innspill
              </Link>
              <p className="text-xs text-muted-foreground">Du kan selv sende innspill via stortinget.no innen gjeldende frist.</p>
            </>
          ) : (
            <Link
              href={routes.horing(hearing.id)}
              className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline"
            >
              Se høringsinformasjon
            </Link>
          )}
        </>
      ) : null}
      {!confirmedOpen ? (
        <p className="text-xs text-muted-foreground">Ingen åpen innspillsfrist er bekreftet her. Du kan fortsatt delta i diskusjonen.</p>
      ) : null}
    </div>
  );
}
