'use client';

import { FORMBRICKS_ACTION_POLL_VOTED } from '@/lib/formbricks/actions';
import {
  FORMBRICKS_FIRST_VOTE_DELAY_MS,
  markFirstSiteVoteDone,
  readFirstSiteVoteDone,
  readFirstVoteSurveySampleIncluded,
} from '@/lib/formbricks/first-vote';
import { FORMBRICKS_ACTION_FIRST_POLL_VOTED } from '@/lib/formbricks/actions';
import { trackFormbricksAction } from '@/lib/formbricks/track-client';

export type PollVoteFormbricksSource = 'site' | 'embed';

export function notifyPollVoteSuccess(source: PollVoteFormbricksSource): void {
  if (source === 'embed') return;

  const wasFirst = !readFirstSiteVoteDone();
  markFirstSiteVoteDone();

  trackFormbricksAction(FORMBRICKS_ACTION_POLL_VOTED);

  if (!wasFirst) return;
  if (!readFirstVoteSurveySampleIncluded()) return;

  window.setTimeout(() => {
    trackFormbricksAction(FORMBRICKS_ACTION_FIRST_POLL_VOTED);
  }, FORMBRICKS_FIRST_VOTE_DELAY_MS);
}