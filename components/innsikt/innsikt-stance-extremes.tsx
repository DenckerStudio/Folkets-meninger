import Link from 'next/link';
import type { PublicInsightSummary } from '@/lib/innsikt/public-insight-summary';
import { routes } from '@/lib/routes';

type InnsiktStanceExtremesProps = {
  summary: PublicInsightSummary | null;
};

export function InnsiktStanceExtremes({ summary }: InnsiktStanceExtremesProps) {
  const split = summary?.mostSplitIssues ?? [];
  const consensus = summary?.mostConsensusIssues ?? [];
  const byCategory = summary?.topIssuePerCategory ?? [];

  if (!split.length && !consensus.length && !byCategory.length) return null;

  return (
    <section className="space-y-6" aria-labelledby="innsikt-extremes-heading">
      <h2 id="innsikt-extremes-heading" className="text-xl font-bold text-foreground sm:text-2xl">
        Saker med størst uenighet og enighet
      </h2>

      <div className="grid gap-6 lg:grid-cols-2">
        {split.length > 0 ? (
          <MotionList
            title="Mest delte saker"
            description="Nær 50/50 mellom enig og uenig (minst 5 holdninger)"
            items={split.map((row) => ({
              id: row.issueId,
              title: row.title,
              meta: `${Math.round((1 - Math.abs(row.enig - row.uenig) / row.engaged) * 100)} % nær delt`,
            }))}
          />
        ) : null}
        {consensus.length > 0 ? (
          <MotionList
            title="Størst enighet"
            description="Høyest andel på én side (minst 5 holdninger)"
            items={consensus.map((row) => ({
              id: row.issueId,
              title: row.title,
              meta: `${row.dominancePercent} % ${row.leading === 'enig' ? 'enig' : 'uenig'}`,
            }))}
          />
        ) : null}
      </div>

      {byCategory.length > 0 ? (
        <MotionList
          title="Mest engasjerte sak per tema"
          description="Kategori med flest enig/uenig-holdninger"
          items={byCategory.map((row) => ({
            id: row.issueId,
            title: row.title,
            meta: `${row.category} · ${row.engaged} holdninger`,
          }))}
        />
      ) : null}
    </section>
  );
}

function MotionList({
  title,
  description,
  items,
}: {
  title: string;
  description: string;
  items: Array<{ id: string; title: string; meta: string }>;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      <ul className="mt-4 space-y-3">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-2">
            <Link
              href={routes.sak(item.id)}
              className="inline-flex min-h-11 items-center font-medium text-brand hover:underline"
            >
              {item.title}
            </Link>
            <span className="text-xs tabular-nums text-muted-foreground">{item.meta}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
