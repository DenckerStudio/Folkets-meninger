import type { PublicInsightWeeklyBucket } from '@/lib/innsikt/public-insight-summary';

type InnsiktWeeklyActivityProps = {
  buckets: PublicInsightWeeklyBucket[];
};

function formatCell(value: number | null): string {
  return value == null ? '—' : String(value);
}

export function InnsiktWeeklyActivity({ buckets }: InnsiktWeeklyActivityProps) {
  if (!buckets.length) return null;

  return (
    <section className="space-y-3" aria-labelledby="innsikt-weekly-heading">
      <h2 id="innsikt-weekly-heading" className="text-xl font-bold text-foreground sm:text-2xl">
        Ukentlig aktivitet
      </h2>
      <p className="text-sm text-muted-foreground">
        Holdninger (enig/uenig) og avstemningsstemmer per uke. Tomme felt betyr færre enn 5 registrerte
        hendelser den uken.
      </p>
      <WeeklyActivityTable buckets={buckets} />
    </section>
  );
}

function WeeklyActivityTable({ buckets }: { buckets: PublicInsightWeeklyBucket[] }) {
  const recent = buckets.slice(-8);
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full min-w-[28rem] text-left text-sm">
        <caption className="sr-only">Ukentlig aktivitet siste uker</caption>
        <thead className="border-b border-border bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-medium">Uke</th>
            <th className="px-4 py-3 font-medium">Holdninger</th>
            <th className="px-4 py-3 font-medium">Avstemningsstemmer</th>
          </tr>
        </thead>
        <tbody>
          {recent.map((bucket) => (
            <tr key={bucket.weekKey} className="border-b border-border last:border-0">
              <td className="px-4 py-3 font-medium text-foreground">{bucket.weekStart}</td>
              <td className="px-4 py-3 tabular-nums text-muted-foreground">
                {formatCell(bucket.stances)}
              </td>
              <td className="px-4 py-3 tabular-nums text-muted-foreground">
                {formatCell(bucket.pollVotes)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}