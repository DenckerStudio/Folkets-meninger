import type { InnsiktPollFylkeSection } from '@/lib/innsikt/load-page-data';
import { INNSIKT_FYLKE_BELOW_THRESHOLD_LABEL } from '@/lib/innsikt/privacy';

type InnsiktPollFylkeProps = {
  sections: InnsiktPollFylkeSection[];
};

export function InnsiktPollFylke({ sections }: InnsiktPollFylkeProps) {
  if (!sections.length) return null;

  return (
    <section className="space-y-4" aria-labelledby="innsikt-fylke-heading">
      <h2 id="innsikt-fylke-heading" className="text-xl font-bold text-foreground sm:text-2xl">
        Fylkesfordeling per avstemning
      </h2>
      <p className="text-sm text-muted-foreground">
        Anonyme aggregater per fylke. Fylker med færre enn 5 stemmer vises uten tall.
      </p>
      {sections.map((section) => (
        <div key={section.pollId} className="space-y-2">
          <h3 className="text-base font-semibold text-foreground">{section.title}</h3>
          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <caption className="sr-only">Resultater per fylke for {section.title}</caption>
              <thead className="border-b border-border bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Fylke</th>
                  <th className="px-4 py-3 font-medium">Ja</th>
                  <th className="px-4 py-3 font-medium">Nei</th>
                  <th className="px-4 py-3 font-medium">Blank</th>
                </tr>
              </thead>
              <tbody>
                {section.byFylke.map((row) => (
                  <tr key={row.code} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 font-medium text-foreground">{row.name}</td>
                    {row.sufficientData ? (
                      <>
                        <td className="px-4 py-3 text-muted-foreground">{row.ja}</td>
                        <td className="px-4 py-3 text-muted-foreground">{row.nei}</td>
                        <td className="px-4 py-3 text-muted-foreground">{row.blank}</td>
                      </>
                    ) : (
                      <td colSpan={3} className="px-4 py-3 text-muted-foreground">
                        {row.belowThresholdLabel ?? INNSIKT_FYLKE_BELOW_THRESHOLD_LABEL}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </section>
  );
}