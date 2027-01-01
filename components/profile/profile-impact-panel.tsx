import React from 'react';
import Link from 'next/link';
import { ArrowRight, ChartNoAxesColumn, FileText, Vote } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { ProfileCard } from '@/components/profile/profile-card';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { buttonVariants } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { minSideSectionHref } from '@/lib/min-side/sections';
import type { UserProfileImpact } from '@/lib/profile/user-impact-model';

type ProfileImpactPanelProps = {
  impact: UserProfileImpact | null;
  loading?: boolean;
  error?: boolean;
  showHistoryLink?: boolean;
};

function majoritySummaryText(impact: UserProfileImpact): string {
  const { alignedCount, comparableCount, percent } = impact.majorityAlignment;
  if (comparableCount === 0) {
    return 'Vi trenger minst fem holdninger per sak fra andre brukere før vi kan sammenligne med flertallet.';
  }
  const sakLabel = comparableCount === 1 ? 'sak' : 'saker';
  const percentText = percent === null ? '' : ` (${percent} %)`;
  return `På ${alignedCount} av ${comparableCount} ${sakLabel} er du i tråd med flertallet blant brukerne${percentText}.`;
}

export function ProfileImpactPanel({ impact, loading = false, error = false, showHistoryLink = true }: ProfileImpactPanelProps) {
  if (loading) return <p className="text-sm text-muted-foreground" role="status">Laster…</p>;

  if (error || !impact) {
    return (
      <p className="rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground" role="status">
        Kunne ikke laste påvirkningsdata akkurat nå. Prøv igjen senere.
      </p>
    );
  }

  if (impact.opinionatedIssueCount === 0) {
    return (
      <ProfileCard title="Kom i gang" description="Finn en sak som betyr noe for deg. Når du markerer en holdning, får du oversikt over aktivitet og avstemninger her.">
        <Link
          href={routes.saker}
          className={buttonVariants({ className: 'min-h-11 gap-2 bg-brand px-4 text-brand-foreground hover:bg-brand/90' })}
        >
          Utforsk saker <ArrowRight className="size-4" aria-hidden />
        </Link>
      </ProfileCard>
    );
  }

  const pollIssues = impact.pollIssues;
  const comparable = impact.majorityAlignment.comparableCount > 0 && impact.majorityAlignment.percent !== null;

  return (
    <div className="min-w-0 space-y-4">
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatTile
          icon={FileText}
          label="Saker du har ment noe om"
          value={String(impact.opinionatedIssueCount)}
          detail="Registrerte holdninger på saker."
        />
        <StatTile
          icon={ChartNoAxesColumn}
          label="I tråd med flertallet"
          value={comparable ? `${impact.majorityAlignment.percent} %` : 'Ikke nok data'}
          detail={majoritySummaryText(impact)}
        />
        <StatTile
          icon={Vote}
          label="Saker med avstemning"
          value={String(pollIssues.length)}
          detail="Avstemninger på saker du har markert holdning på."
        />
      </dl>
      {pollIssues.length > 0 ? (
        <ProfileCard
          title="Dine saker med avstemning"
          description="Nei / blank / ja-avstemninger i appen."
        >
          <ul className="divide-y divide-border">
            {pollIssues.map((item) => (
              <li key={item.issueId}>
                <Link
                  href={routes.sak(item.issueId)}
                  className="flex min-h-12 min-w-0 items-center gap-2 rounded-lg py-2 text-sm font-medium text-foreground hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="min-w-0 flex-1 break-words">{item.title}</span>
                  <ArrowRight className="size-4 shrink-0 text-brand" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </ProfileCard>
      ) : null}
      {showHistoryLink ? (
        <Link
          href={minSideSectionHref('mine-holdninger')}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Se alle holdninger
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}

function StatTile({ icon: Icon, label, value, detail }: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <SurfaceCard padded={false} className="min-w-0 p-4 sm:p-5">
      <dt className="flex min-w-0 items-center gap-2 text-sm font-medium leading-snug text-muted-foreground">
        <Icon className="size-4 shrink-0 text-brand" aria-hidden />
        <span>{label}</span>
      </dt>
      <dd className="mt-3 break-words text-2xl font-semibold tracking-tight tabular-nums text-foreground sm:text-3xl">{value}</dd>
      <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">{detail}</dd>
    </SurfaceCard>
  );
}
