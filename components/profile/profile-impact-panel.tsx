import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/empty-state';
import { routes } from '@/lib/routes';
import { minSideSectionHref } from '@/lib/min-side/sections';
import type { UserProfileImpact } from '@/lib/profile/user-impact-model';

type ProfileImpactPanelProps = {
  impact: UserProfileImpact | null;
  loading?: boolean;
  error?: boolean;
};

function majoritySummaryText(impact: UserProfileImpact): string {
  const { alignedCount, comparableCount, percent } = impact.majorityAlignment;
  if (comparableCount === 0) {
    return 'Vi trenger minst fem holdninger per sak fra andre brukere før vi kan sammenligne deg med flertallet.';
  }
  const sakLabel = comparableCount === 1 ? 'sak' : 'saker';
  const percentText = percent === null ? '' : ` (${percent} %)`;
  return `På ${alignedCount} av ${comparableCount} ${sakLabel} er du i tråd med flertallet blant brukerne${percentText}.`;
}

export function ProfileImpactPanel({ impact, loading = false, error = false }: ProfileImpactPanelProps) {
  if (loading) {
    return <p className="text-sm text-muted-foreground">Laster…</p>;
  }

  if (error || !impact) {
    return (
      <p className="rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
        Kunne ikke laste påvirkningsdata akkurat nå. Prøv igjen senere.
      </p>
    );
  }

  const hasOpinions = impact.opinionatedIssueCount > 0;

  if (!hasOpinions) {
    return (
      <EmptyState
        title="Ingen påvirkning ennå"
        description="Når du markerer holdning på saker, viser vi hvor mange du har tatt stilling til og hvordan du ligger an mot andre."
        action={
          <Link
            href={routes.saker}
            className="inline-flex min-h-11 items-center rounded-xl bg-brand px-6 py-3 text-sm font-medium text-brand-foreground hover:bg-brand/90"
          >
            Utforsk saker
          </Link>
        }
      />
    );
  }

  const pollIssues = impact.pollIssues;
  const sakLabel = impact.opinionatedIssueCount === 1 ? 'sak' : 'saker';

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <StatTile
          label="Saker du har ment noe om"
          value={String(impact.opinionatedIssueCount)}
          detail={`Du har markert holdning på ${impact.opinionatedIssueCount} ${sakLabel}.`}
        />
        <StatTile
          label="I tråd med flertallet"
          value={
            impact.majorityAlignment.comparableCount > 0 && impact.majorityAlignment.percent !== null
              ? `${impact.majorityAlignment.percent} %`
              : '–'
          }
          detail={majoritySummaryText(impact)}
        />
      </div>

      <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h3 className="text-base font-semibold text-foreground">Dine saker med avstemning</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Blant sakene du har markert holdning på, har disse også Nei/Blank/Ja-avstemning i appen.
        </p>
        {pollIssues.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Ingen av sakene dine har avstemning i appen ennå.{' '}
            <Link href={routes.saker} className="font-medium text-brand hover:underline">
              Utforsk saker
            </Link>
          </p>
        ) : (
          <ul className="mt-4 space-y-2">
            {pollIssues.map((item) => (
              <li key={item.issueId}>
                <Link
                  href={routes.sak(item.issueId)}
                  className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand hover:underline"
                >
                  {item.title}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p>
        <Link
          href={minSideSectionHref('mine-holdninger')}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand hover:underline"
        >
          Se alle holdninger
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </p>
    </div>
  );
}

function StatTile({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 text-3xl font-semibold text-foreground">{value}</p>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{detail}</p>
    </div>
  );
}