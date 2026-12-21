import Link from 'next/link';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import type { OrdVsHandlingRow } from '@/lib/stortinget-sporsmal/crosslink/types';
import { routes } from '@/lib/routes';

type PolitikerOrdVsHandlingSectionProps = {
  rows: OrdVsHandlingRow[];
};

function voteLabel(vote: OrdVsHandlingRow['representantVote']): string {
  if (vote === 'for') return 'For';
  if (vote === 'mot') return 'Mot';
  return 'Ikke til stede';
}

export function PolitikerOrdVsHandlingSection({ rows }: PolitikerOrdVsHandlingSectionProps) {
  if (rows.length === 0) return null;

  return (
    <SurfaceCard className="space-y-4 p-4 sm:p-5" padded={false}>
      <div>
        <h3 className="text-lg font-semibold text-foreground">Ord vs. handling</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Spørsmål og svar i Stortinget, sammen med politikerens stemme i avstemning på samme sak eller
          tema.
        </p>
      </div>
      <ul className="divide-y divide-border rounded-xl border border-border">
        {rows.map((row) => (
          <li key={`${row.sporsmalId}-${row.issueId}`} className="space-y-2 px-4 py-4 text-sm">
            <p className="text-base font-medium text-foreground">{row.temaLabel}</p>
            <p className="text-sm text-muted-foreground">
              <Link
                href={routes.sporsmalDetail(row.sporsmalId)}
                className="inline-flex min-h-11 items-center font-medium text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
              >
                {row.sporsmalTitle}
              </Link>
            </p>
            <p className="text-sm text-foreground">
              Stemme i Stortinget:{' '}
              <span className="font-medium">{voteLabel(row.representantVote)}</span>
              {' · '}
              <Link
                href={routes.sak(row.issueId)}
                className="inline-flex min-h-11 items-center font-medium text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
              >
                {row.issueTitle}
              </Link>
              {row.voteringTema ? (
                <span className="text-muted-foreground"> ({row.voteringTema})</span>
              ) : null}
            </p>
          </li>
        ))}
      </ul>
    </SurfaceCard>
  );
}