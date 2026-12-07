'use client';

import { useEffect, useRef, useState } from 'react';
import { PollBallot } from '@/components/polls/poll-ballot';
import { useAuth } from '@/hooks/use-auth';
import type { LandingHeroOpenPoll } from '@/lib/landing/home-data';
import { redactPollTotalsForViewer } from '@/lib/polls/poll-distribution-reveal';
import { readStashedPollChoice, stashPollChoice } from '@/lib/polls/poll-choice-stash';
import { POLL_BALLOT_CHOICES } from '@/lib/polls/labels';
import type { PollChoice, PollTotals } from '@/lib/polls/types';
import { routes } from '@/lib/routes';

/** Hero bruker samme ballot som dashboard: Nei → Blank → Ja (`POLL_BALLOT_CHOICES`). */
export const HERO_OPEN_POLL_BALLOT_CHOICE_ORDER = POLL_BALLOT_CHOICES;

type HeroOpenPollBallotProps = {
  poll: LandingHeroOpenPoll;
};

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
        const data = (await res.json()) as { error?: string; totals?: PollTotals };
        if (!res.ok) {
          restoreStarted.current = false;
          return;
        }
        const nextTotals = data.totals ?? totals;
        setTotals(redactPollTotalsForViewer(nextTotals, true, true));
        setUserVote(stashed);
        stashPollChoice(poll.pollId, null);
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
    />
  );
}