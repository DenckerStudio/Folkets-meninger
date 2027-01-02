'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { PollVoteProgress } from '@/components/polls/poll-vote-progress';
import { POLL_ENDED_USER_MESSAGE } from '@/lib/polls/format';
import { PollDistributionAwaitingAggregateNote } from '@/components/polls/poll-distribution-awaiting-aggregate';
import {
  redactPollTotalsForViewer,
  shouldShowPollDistributionAwaitingNote,
} from '@/lib/polls/poll-distribution-reveal';
import { pollBallotRunningTextPhraseSentenceStart } from '@/lib/polls/ballot-buttons';
import { POLL_BALLOT_CHOICES, pollChoiceLabel } from '@/lib/polls/labels';
import type { PollChoice, PollTotals } from '@/lib/polls/types';
import {
  PollBallotDistributionBar,
  PollBallotDistributionBarDisplay,
} from '@/components/polls/poll-ballot-distribution-bar';
import { stashPollChoice } from '@/lib/polls/poll-choice-stash';
import { routes } from '@/lib/routes';
import { loginWithNext } from '@/lib/safe-redirect';
import { NonRepresentativeNotice } from '@/components/trust/non-representative-notice';
import { PollMethodologyLink } from '@/components/trust/poll-methodology-link';
import { cn } from '@/lib/utils';
import { notifyPollVoteSuccess } from '@/lib/formbricks/poll-vote-tracking';
import { useFormbricksTransientSuppression } from '@/hooks/use-formbricks-transient-suppression';
import { trackRybbitEvent } from '@/lib/analytics/rybbit-events';

type PollBallotProps = {
  pollId: string;
  votingOpen: boolean;
  initialTotals: PollTotals;
  initialVote: PollChoice | null;
  loginNext?: string;
  compact?: boolean;
  /** La gjester trykke på valg og sendes til innlogging med valget lagret. */
  guestVoteIntent?: boolean;
  /** Fast rekkefølge Nei → Blank → Ja; default {@link POLL_BALLOT_CHOICES}. */
  ballotChoices?: readonly PollChoice[];
  progressTone?: 'default' | 'hero';
  /** Detail page only: re-evaluate server-authorized regional results after a successful vote. */
  refreshAfterVote?: boolean;
};

export function PollBallot({
  pollId,
  votingOpen,
  initialTotals,
  initialVote,
  loginNext,
  compact = false,
  guestVoteIntent = false,
  ballotChoices = POLL_BALLOT_CHOICES,
  progressTone = 'default',
  refreshAfterVote = false,
}: PollBallotProps) {
  const { user } = useAuth();
  const router = useRouter();
  const [totals, setTotals] = useState(initialTotals);
  const [userVote, setUserVote] = useState<PollChoice | null>(initialVote);
  const hasVoted = Boolean(userVote);
  const viewerTotals = redactPollTotalsForViewer(totals, votingOpen, hasVoted);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useFormbricksTransientSuppression('voting', busy);

  const vote = async (choice: PollChoice) => {
    if (!votingOpen || userVote || busy) return;
    if (!user) {
      const returnPath = loginNext ?? routes.poll(pollId);
      if (guestVoteIntent) {
        stashPollChoice(pollId, choice);
      }
      router.push(loginWithNext(returnPath));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/polls', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pollId, choice }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke registrere stemme');
        return;
      }
      if (data.totals) setTotals(data.totals);
      setUserVote(choice);
      notifyPollVoteSuccess('site', {
        isFirstVote: data.isFirstVote === true,
      });
      trackRybbitEvent('poll_vote', { poll_id: pollId });
      // The server still decides whether county aggregates may be revealed.
      if (refreshAfterVote) router.refresh();
    } catch {
      setError('En feil oppstod');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      data-poll-ballot=""
      className={cn('rr-mask', !compact && 'rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5')}
    >
      {compact ? null : (
        <>
          <h2 className="text-lg font-semibold text-foreground">{votingOpen ? 'Hva mener du?' : 'Resultat'}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {votingOpen
              ? `${pollBallotRunningTextPhraseSentenceStart()}. Stemmen telles i samlet statistikk uten navn.`
              : 'Resultatet viser stemmene som ble avgitt i denne avstemningen.'}
          </p>
          <NonRepresentativeNotice count={totals.total} countLabel="stemmer" countLabelSingular="stemme" className="mt-2" />
          <PollMethodologyLink className="mt-2" />
        </>
      )}
      {votingOpen ? (
        <PollBallotDistributionBar
          totals={viewerTotals}
          votingOpen={votingOpen}
          userVote={userVote}
          choices={ballotChoices}
          busy={busy}
          disabled={!user && !guestVoteIntent}
          onVote={(choice) => void vote(choice)}
          compact={compact}
          className={compact ? 'mt-0' : 'mt-4'}
        />
      ) : null}
      {votingOpen && compact && !hasVoted ? (
        <PollVoteProgress
          total={totals.total}
          votingOpen
          className="mt-2"
          tone={progressTone}
        />
      ) : null}
      {votingOpen && shouldShowPollDistributionAwaitingNote(votingOpen, hasVoted, totals) ? (
        <PollDistributionAwaitingAggregateNote
          total={totals.total}
          votingOpen
          className={compact ? 'mt-2' : 'mt-3'}
          tone={progressTone}
        />
      ) : null}
      {!votingOpen ? (
        <>
          <p className={cn('text-sm font-medium text-foreground', compact ? 'mt-0' : 'mt-4')} role="status">
            {POLL_ENDED_USER_MESSAGE}
          </p>
          <PollBallotDistributionBarDisplay
            totals={viewerTotals}
            votingOpen={false}
            hasVoted={hasVoted}
            className={compact ? 'mt-3' : 'mt-4'}
          />
        </>
      ) : null}
      {votingOpen && userVote ? (
        <p className="mt-3 text-sm text-foreground">
          Du har stemt {pollChoiceLabel(userVote).toLowerCase()} (telles uten navn i statistikken).
        </p>
      ) : votingOpen && !user && !guestVoteIntent ? (
        <p className="mt-3 text-sm text-muted-foreground">
          <Link
            href={loginWithNext(loginNext ?? routes.poll(pollId))}
            className="inline-flex min-h-11 items-center py-1 font-medium text-brand underline-offset-2 hover:underline"
          >
            Logg inn for å avgi stemme
          </Link>
          .
        </p>
      ) : null}
      {error ? <p role="alert" className="mt-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p> : null}
    </section>
  );
}
