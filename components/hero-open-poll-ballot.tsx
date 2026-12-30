'use client';

import { useEffect, useRef, useState } from 'react';
import { PollBallot } from '@/components/polls/poll-ballot';
import { useAuth } from '@/hooks/use-auth';
import type { LandingHeroOpenPoll } from '@/lib/landing/home-data';
import { redactPollTotalsForViewer } from '@/lib/polls/poll-distribution-reveal';
import { POLL_BALLOT_BUTTON_ORDER } from '@/lib/polls/ballot-buttons';
import { readStashedPollChoice, stashPollChoice } from '@/lib/polls/poll-choice-stash';
import type { PollChoice, PollTotals } from '@/lib/polls/types';
import { routes } from '@/lib/routes';
import { notifyPollVoteSuccess } from '@/lib/formbricks/poll-vote-tracking';
import { trackRybbitEvent } from '@/lib/analytics/rybbit-events';

type HeroOpenPollBallotProps = {
  poll: LandingHeroOpenPoll;
};

/** Forside-stemming via {@link PollBallot} (Nei → Blank → Ja, se `POLL_BALLOT_CHOICES`). */
export function HeroOpenPollBallot({ poll }: HeroOpenPollBallotProps) {
  const { user, loading } = useAuth();
  const [totals, setTotals] = useState<PollTotals>(poll.initialTotals);
  const [userVote, setUserVote] = useState<PollChoice | null>(poll.initialVote);
  const restoreStarted = useRef(false);

  useEffect(() => {
    if (loading || !user || userVote || restoreStarted.current) return;
    const stashed = readStashedPollChoice(poll.pollId);
    if (!stashed) return;
    restoreStarted.current = true;

    void (async () => {
      try {
        const res = await fetch('/api/polls', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pollId: poll.pollId, choice: stashed }),
        });
        const data = (await res.json()) as {
          error?: string;
          totals?: PollTotals;
          isFirstVote?: boolean;
        };
        if (!res.ok) {
          restoreStarted.current = false;
          return;
        }
        const nextTotals = data.totals ?? totals;
        setTotals(redactPollTotalsForViewer(nextTotals, true, true));
        setUserVote(stashed);
        stashPollChoice(poll.pollId, null);
        notifyPollVoteSuccess('site', { isFirstVote: data.isFirstVote === true });
        trackRybbitEvent('poll_vote', { poll_id: poll.pollId });
      } catch {
        restoreStarted.current = false;
      }
    })();
  }, [loading, poll.pollId, totals, user, userVote]);

  return (
    <PollBallot
      key={`${poll.pollId}-${userVote ?? 'pending'}`}
      pollId={poll.pollId}
      votingOpen
      initialTotals={totals}
      initialVote={userVote}
      loginNext={routes.home}
      compact
      guestVoteIntent
      ballotChoices={POLL_BALLOT_BUTTON_ORDER}
      progressTone="hero"
    />
  );
}