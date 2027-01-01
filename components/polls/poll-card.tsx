import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PollVoteProgress } from '@/components/polls/poll-vote-progress';
import { isPollVotingOpen } from '@/lib/polls/format';
import { hasHistoricalPollBackground, HISTORICAL_POLL_BACKGROUND_LABEL } from '@/lib/polls/historical-background';
import { formatPollDisplayTitle } from '@/lib/polls/display-title';
import {
  pollStatusLabel,
  pollTrackLabel,
} from '@/lib/polls/labels';
import type { PollRecord, PollTotals } from '@/lib/polls/types';
import { PollBallotDistributionBarDisplay } from '@/components/polls/poll-ballot-distribution-bar';
import { ballotShouldShowDistribution } from '@/lib/polls/ballot-distribution-layout';
import { PollDistributionAwaitingAggregateNote } from '@/components/polls/poll-distribution-awaiting-aggregate';
import { shouldShowPollDistributionAwaitingNote } from '@/lib/polls/poll-distribution-reveal';
import { NonRepresentativeNotice } from '@/components/trust/non-representative-notice';
import { PollMethodologyLink } from '@/components/trust/poll-methodology-link';
import { routes } from '@/lib/routes';
import { formatLongDate, formatPollDeadline } from '@/lib/format/date';
import { stripFixedSummaryOpening } from '@/lib/format/summary-opening';

type PollCardProps = {
  poll: PollRecord;
  totals: PollTotals;
  hasVoted?: boolean;
};

export function PollCard({ poll, totals, hasVoted = false }: PollCardProps) {
  const href = routes.poll(poll.id);
  const title = formatPollDisplayTitle(poll.title);
  const deadline = formatPollDeadline(poll.closesAt);
  const published = poll.createdAt ? formatLongDate(poll.createdAt) : undefined;
  const open = isPollVotingOpen(poll);
  const showDistribution = ballotShouldShowDistribution(totals, open, hasVoted);
  const showAwaitingNote = shouldShowPollDistributionAwaitingNote(open, hasVoted, totals);
  const showOpenStemCountOnly = open && !hasVoted;
  const historicalBackground = hasHistoricalPollBackground(poll);
  const neutralSummary = stripFixedSummaryOpening(poll.neutralSummary);

  return (
    <article className="relative space-y-3 rounded-2xl border border-border bg-card p-4 shadow-sm motion-safe:transition-shadow hover:shadow-md sm:p-5">
      <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
        <span className="rounded-full bg-brand/10 px-2.5 py-0.5 text-brand">{pollTrackLabel(poll.track)}</span>
        <span className="rounded-full bg-muted px-2.5 py-0.5 text-foreground">
          {open ? pollStatusLabel(poll.status) : 'Avsluttet'}
        </span>
        {hasVoted ? <span className="rounded-full border border-border px-2.5 py-0.5 text-muted-foreground">Du har stemt</span> : null}
        {deadline ? (
          <span className="text-muted-foreground">
            {open ? `Stenger ${deadline}` : `Frist ${deadline}`}
          </span>
        ) : published ? (
          <span className="text-muted-foreground">Publisert {published}</span>
        ) : null}
      </div>
      <div className="space-y-1.5">
        <h3 className="break-words text-lg font-semibold leading-snug text-foreground">
          <Link
            href={href}
            className="group flex min-h-11 items-start justify-between gap-3 rounded-lg hover:text-brand after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            <span>{title}</span>
            <ArrowRight className="mt-1 h-5 w-5 shrink-0 text-brand motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden="true" />
            <span className="sr-only">{open ? ' – les avstemning' : ' – se resultat'}</span>
          </Link>
        </h3>
        {historicalBackground ? <p className="text-sm leading-relaxed text-muted-foreground">{HISTORICAL_POLL_BACKGROUND_LABEL}. Originalteksten kan leses på avstemningen.</p> : neutralSummary ? <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{neutralSummary}</p> : null}
      </div>
      {showDistribution ? (
        <div className="space-y-1.5 border-t border-border/70 pt-3">
          <PollBallotDistributionBarDisplay totals={totals} votingOpen={open} hasVoted={hasVoted} />
          <NonRepresentativeNotice />
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <PollVoteProgress total={totals.total} votingOpen={open} />
            <PollMethodologyLink className="relative z-10" />
          </div>
        </div>
      ) : showAwaitingNote ? (
        <PollDistributionAwaitingAggregateNote total={totals.total} votingOpen={open} className="border-t border-border/70 pt-3" />
      ) : showOpenStemCountOnly ? (
        <PollVoteProgress total={totals.total} votingOpen={open} className="border-t border-border/70 pt-3" />
      ) : null}
    </article>
  );
}
