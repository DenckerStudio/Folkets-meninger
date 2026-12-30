'use client';

import { FORMBRICKS_ACTION_POLL_VOTED } from '@/lib/formbricks/actions';
import {
  FORMBRICKS_FIRST_VOTE_DELAY_MS,
  markFirstSiteVoteDone,
  readFirstSiteVoteDone,
  readFirstVoteSurveySampleIncluded,
} from '@/lib/formbricks/first-vote';
import { FORMBRICKS_ACTION_FIRST_POLL_VOTED } from '@/lib/formbricks/actions';
import { hasFormbricksFeedbackConsent } from '@/lib/formbricks/consent';
import { trackFormbricksAction } from '@/lib/formbricks/track-client';

export type PollVoteFormbricksSource = 'site' | 'embed';

export type PollVoteFormbricksOptions = {
  /** Server-side first vote (logged-in). Anonymous fallbacks use local flag only. */
  isFirstVote?: boolean;
};

export function notifyPollVoteSuccess(
  source: PollVoteFormbricksSource,
  options?: PollVoteFormbricksOptions,
): void {
  if (source === 'embed') return;
  if (!hasFormbricksFeedbackConsent()) return;

  const wasFirst =
    typeof options?.isFirstVote === 'boolean'
      ? options.isFirstVote
      : !readFirstSiteVoteDone();

  if (typeof options?.isFirstVote !== 'boolean') {
    markFirstSiteVoteDone();
  } else if (options.isFirstVote) {
    markFirstSiteVoteDone();
  }

  trackFormbricksAction(FORMBRICKS_ACTION_POLL_VOTED);

  if (!wasFirst) return;
  if (!readFirstVoteSurveySampleIncluded()) return;

  window.setTimeout(() => {
    if (!hasFormbricksFeedbackConsent()) return;
    trackFormbricksAction(FORMBRICKS_ACTION_FIRST_POLL_VOTED);
  }, FORMBRICKS_FIRST_VOTE_DELAY_MS);
}