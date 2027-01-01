import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { SakProcessingBadge } from '@/components/sak/sak-meta';
import { getSakKindLabel } from '@/lib/stortinget-sak-presentation';
import { SAK_CATEGORY_BADGE_CLASS, SAK_KIND_BADGE_CLASS } from '@/lib/sak-status';
import { formatVotingDaysLeftLabel } from '@/lib/sak-voting-window';
import { ISSUE_STANCE_LABELS, type IssueStance } from '@/lib/stances/types';
import { routes } from '@/lib/routes';
import type { SakListItem } from '@/lib/stortinget';

type SakDiscoveryCardProps = {
  issue: SakListItem;
  labels: readonly string[];
  stance?: IssueStance;
};

/** One clear case link and a separate, independently interactive status explanation. */
export function SakDiscoveryCard({ issue, labels, stance }: SakDiscoveryCardProps) {
  const sakKindLabel = issue.sakKind ? getSakKindLabel(issue.sakKind) : null;

  return (
    <SurfaceCard padded={false} className="motion-safe:transition-shadow hover:shadow-md">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4 sm:px-5 sm:pt-5">
        <div className="[&_button]:min-h-11 [&_button]:min-w-11">
          <SakProcessingBadge status={issue.status} size="sm" tooltipAlign="center" />
        </div>
        {issue.sakKind ? (
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${SAK_KIND_BADGE_CLASS}`}>
            {sakKindLabel}
          </span>
        ) : null}
        {issue.category && (!issue.sakKind || issue.category !== sakKindLabel) ? (
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${SAK_CATEGORY_BADGE_CLASS}`}>
            {issue.category}
          </span>
        ) : null}
      </div>
      <Link
        href={routes.sak(String(issue.id))}
        className="group block min-w-0 space-y-3 rounded-2xl p-4 pt-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5 sm:pt-3"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h3 className="break-words text-lg font-semibold leading-snug text-foreground motion-safe:transition-colors group-hover:text-brand">{issue.title}</h3>
            {issue.henvisning ? <p className="break-words text-xs text-muted-foreground">{issue.henvisning}</p> : null}
            {issue.summary ? <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{issue.summary}</p> : null}
          </div>
          <ArrowRight className="mt-1 h-5 w-5 shrink-0 text-brand motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden="true" />
        </div>
        {labels.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {labels.slice(0, 3).map(label => (
              <span key={`${issue.id}-${label}`} className="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-medium text-brand">{label}</span>
            ))}
          </div>
        ) : null}
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-border/70 pt-2 text-xs">
          <div className="text-muted-foreground">
            {issue.votingOpen && issue.votingDaysLeft ? (
              <span className="font-medium text-emerald-700 dark:text-emerald-300">{formatVotingDaysLeftLabel(issue.votingDaysLeft)}</span>
            ) : issue.date ? <span>Sist oppdatert: {issue.date}</span> : null}
          </div>
          {stance ? (
            <span className="font-medium text-foreground">Din holdning: {ISSUE_STANCE_LABELS[stance]}</span>
          ) : (
            <span className="font-medium text-brand">Les saken og marker holdning</span>
          )}
        </div>
      </Link>
    </SurfaceCard>
  );
}
