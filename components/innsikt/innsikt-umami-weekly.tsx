import { formatNumber } from '@/lib/utils';
import type { UmamiWeeklyVisitorsResult } from '@/lib/innsikt/umami-weekly-visitors';

type InnsiktUmamiWeeklyProps = {
  umami: UmamiWeeklyVisitorsResult;
};

export function InnsiktUmamiWeekly({ umami }: InnsiktUmamiWeeklyProps) {
  if (umami.status !== 'ready' || umami.weeks.length === 0) {
    return null;
  }

  const recent = umami.weeks.slice(-6);
  const latest = recent[recent.length - 1];

  return (
    <section className="space-y-3" aria-labelledby="innsikt-traffic-heading">
      <h2 id="innsikt-traffic-heading" className="text-xl font-bold text-foreground sm:text-2xl">
        Besøk på nettsiden (grov ukentlig sum)
      </h2>
      <p className="text-sm text-muted-foreground">
        Omtrentlig antall besøkende per uke på folkets-meninger.no. Vi viser ikke side-, land- eller
        kildestatistikk her.
      </p>
      {latest ? (
        <p className="text-sm text-muted-foreground">
          Siste fullstendige uke: omtrent {formatNumber(latest.value)} besøkende.
        </p>
      ) : null}
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[20rem] text-left text-sm">
          <caption className="sr-only">Ukentlige besøkende</caption>
          <thead className="border-b border-border bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Uke</th>
              <th className="px-4 py-3 font-medium">Besøkende</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((week) => (
              <tr key={week.key} className="border-b border-border last:border-0">
                <td className="px-4 py-3 font-medium text-foreground">{week.label}</td>
                <td className="px-4 py-3 tabular-nums text-muted-foreground">
                  {formatNumber(week.value)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}