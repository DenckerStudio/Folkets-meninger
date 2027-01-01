import Link from 'next/link';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { OpinionAuthorLabel } from '@/components/opinions/opinion-author-label';
import { OpinionPointsList } from '@/components/opinions/opinion-points-list';
import { OpinionShareButton } from '@/components/opinions/opinion-share-button';
import { SystemOpinionWriteCta } from '@/components/opinions/system-opinion-write-cta';
import { formatOpinionDate, stanceLabel, STANCE_VISUAL } from '@/lib/opinions/labels';
import type { OpinionListItem } from '@/lib/opinions/types';
import { formatNumber } from '@/lib/utils';
import { routes } from '@/lib/routes';
import { GlossaryRichText } from '@/components/glossary/glossary-rich-text';

type OpinionCardProps = {
  opinion: OpinionListItem;
};

export function OpinionCard({ opinion }: OpinionCardProps) {
  const visual = STANCE_VISUAL[opinion.stance];

  return (
    <article>
      <SurfaceCard padded={false} className="overflow-hidden motion-safe:transition-shadow hover:shadow-md">
        <div className="space-y-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className="inline-flex items-center rounded-full px-2.5 py-0.5 font-semibold"
              style={{ backgroundColor: visual.bg, color: visual.fg, boxShadow: opinion.stance === 'blank' ? `inset 0 0 0 1px ${visual.ring}` : undefined }}
            >
              {stanceLabel(opinion.stance)}
            </span>
            {opinion.stortingetIssueId ? (
              <span className="min-w-0 break-words rounded-full bg-brand/10 px-2.5 py-0.5 font-medium text-brand">
                {opinion.issueTitle ?? `Sak ${opinion.stortingetIssueId}`}
              </span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <OpinionAuthorLabel opinion={opinion} />
            <span className="text-xs text-muted-foreground">{formatOpinionDate(opinion.createdAt)}</span>
          </div>
          <h3 className="break-words text-lg font-semibold leading-snug text-foreground">
            <Link href={routes.opinion(opinion.id)} className="group flex min-h-11 items-start justify-between gap-3 rounded-lg hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span>{opinion.title}</span>
              <span className="flex shrink-0 items-center gap-1 pt-1 text-xs font-medium text-brand">
                <span className="sr-only sm:not-sr-only">Les og svar</span>
                <ArrowRight className="h-4 w-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </Link>
          </h3>
          <OpinionPointsList points={opinion.points} compact />
          {opinion.body.trim() ? (
            <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
              <GlossaryRichText text={opinion.body} />
            </p>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border/70 pt-2">
            {opinion.replyCounts ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span className="font-medium text-foreground">{formatNumber(opinion.replyCounts.total)}</span> svar
                </span>
                <span className="text-xs">
                  Imot {formatNumber(opinion.replyCounts.imot)} · Blank {formatNumber(opinion.replyCounts.blank)} · For {formatNumber(opinion.replyCounts.for)}
                </span>
              </div>
            ) : <span className="text-xs text-muted-foreground">Les og svar på meningen</span>}
            <OpinionShareButton opinion={opinion} />
          </div>
        </div>
        {opinion.systemGenerated ? <SystemOpinionWriteCta stortingetIssueId={opinion.stortingetIssueId} /> : null}
      </SurfaceCard>
    </article>
  );
}
