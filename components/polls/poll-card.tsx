import Link from 'next/link';
import { PollVoteProgress } from '@/components/polls/poll-vote-progress';
import { isPollVotingOpen, POLL_ENDED_USER_MESSAGE } from '@/lib/polls/format';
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
import { PollMethodologyLink } from '@/components/trust/poll-methodology-link';
import { routes } from '@/lib/routes';
import { formatLongDate, formatPollDeadline } from '@/lib/format/date';
import { stripFixedSummaryOpening } from '@/lib/format/summary-opening';
import { cn } from '@/lib/utils';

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
  const neutralSummary = stripFixedSummaryOpening(poll.neutralSummary);

  return (
    <article className="relative rounded-2xl border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md">
      <Link
        href={href}
        className="absolute inset-0 z-10 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
        aria-label={`Åpne avstemning: ${title}`}
      />
      <div className="relative flex flex-wrap items-center gap-2 text-xs font-medium">
        <span className="rounded-full bg-brand/10 px-2.5 py-0.5 text-brand">{pollTrackLabel(poll.track)}</span>
        <span className="rounded-full bg-muted px-2.5 py-0.5 text-muted-foreground">
          {open ? pollStatusLabel(poll.status) : 'Avsluttet'}
        </span>
        {deadline ? (
          <span className="text-muted-foreground">
            {open ? `Stenger ${deadline}` : `Stengte ${deadline}`}
          </span>
        ) : published ? (
          <span className="text-muted-foreground">Publisert {published}</span>
        ) : null}
      </div>
      <h2 className="relative mt-3 text-lg font-semibold text-foreground">
        <span className="hover:text-brand">{title}</span>
      </h2>
      {neutralSummary ? (
        <p className="relative mt-2 line-clamp-3 text-sm text-muted-foreground">{neutralSummary}</p>
      ) : null}
      {!open ? (
        <p className="relative mt-3 text-sm font-medium text-foreground">{POLL_ENDED_USER_MESSAGE}</p>
      ) : null}
      {showDistribution ? (
        <>
          <PollBallotDistributionBarDisplay
            totals={totals}
            votingOpen={open}
            hasVoted={hasVoted}
            className="relative mt-4"
          />
          <PollMethodologyLink className="relative mt-2" />
        </>
      ) : showAwaitingNote ? (
        <PollDistributionAwaitingAggregateNote
          total={totals.total}
          votingOpen={open}
          className="relative mt-4"
        />
      ) : showOpenStemCountOnly ? (
        <PollVoteProgress total={totals.total} votingOpen={open} className="relative mt-4" />
      ) : null}
      <div
        className={cn(
          'relative mt-4 flex items-center text-sm',
          showOpenStemCountOnly ? 'justify-end' : 'justify-between',
        )}
      >
        {showOpenStemCountOnly || showAwaitingNote ? null : (
          <PollVoteProgress total={totals.total} votingOpen={open} className="text-sm" />
        )}
        <span className="inline-flex min-h-11 items-center font-medium text-brand">Åpne avstemning</span>
      </div>
    </article>
  );
}
