import Link from 'next/link';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { formatSporsmalDate, getSporsmalSecondaryStatusLabel } from '@/lib/stortinget-sporsmal';
import { loadRelatedSporsmalForStortingetIssue } from '@/lib/stortinget-sporsmal/crosslink/db-load';
import { routes } from '@/lib/routes';
import { getAnonSupabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';

type SakRelatedSporsmalSectionProps = {
  issueId: string;
};

function sporsmalBesvart(row: { besvartDato: string | null; status: string | null }): boolean {
  return Boolean(row.besvartDato && formatSporsmalDate(row.besvartDato));
}

export async function SakRelatedSporsmalSection({ issueId }: SakRelatedSporsmalSectionProps) {
  const supabase = getAnonSupabase();
  const related = await loadRelatedSporsmalForStortingetIssue(supabase, issueId, 8);
  if (related.length === 0) return null;

  return (
    <SurfaceCard className="space-y-4 p-4 sm:p-5" padded={false}>
      <h2 className="text-lg font-semibold text-foreground">Relaterte spørsmål i Stortinget</h2>
      <ul className="divide-y divide-border rounded-xl border border-border">
        {related.map(({ sporsmal }) => {
          const besvart = sporsmalBesvart(sporsmal);
          const statusLabel = getSporsmalSecondaryStatusLabel(sporsmal.status ?? undefined, {
            besvart,
          });
          const datert = formatSporsmalDate(sporsmal.datertDato);
          const fra = sporsmal.sporsmalFraNavn?.trim();
          const til = sporsmal.besvartAvNavn?.trim() ?? sporsmal.sporsmalTilNavn?.trim();

          return (
            <li key={sporsmal.id} className="px-4 py-4">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    'inline-flex min-h-6 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
                    besvart
                      ? 'border border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'border border-amber-200 bg-amber-100 text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300',
                  )}
                >
                  {besvart ? 'Besvart' : 'Ubesvart'}
                </span>
                {statusLabel ? (
                  <span className="text-xs text-muted-foreground">{statusLabel}</span>
                ) : null}
              </div>
              <Link
                href={routes.sporsmalDetail(sporsmal.id)}
                className="inline-flex min-h-11 items-center text-base font-medium text-foreground hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
              >
                {sporsmal.title}
              </Link>
              <p className="mt-1 text-sm text-muted-foreground">
                {fra ? `Spurt av ${fra}` : null}
                {fra && til ? ' · ' : null}
                {til ? `Besvart av ${til}` : null}
                {datert ? `${fra || til ? ' · ' : ''}${datert}` : null}
              </p>
            </li>
          );
        })}
      </ul>
    </SurfaceCard>
  );
}