import 'server-only';

import { payloadPersistReviewInterest } from '@/lib/cms/payload-review-interest';

export {
  clearBackgroundInterestAttempts,
  draftHasPersistedInterestScore,
  draftNeedsLocalAiInterestScore,
  getBackgroundInterestAttempts,
  MAX_BACKGROUND_AI_INTEREST_ATTEMPTS,
  noteBackgroundInterestAttempt,
  resetBackgroundInterestAttemptsForTests,
} from '@/lib/admin/editorial-insight/interest-score-eligibility';

export async function persistBlogDraftInterestScore(
  draftId: string,
  interestScore: number,
  interestRationale: string,
  aiUsed: boolean,
  options: { ifUnmodifiedSince?: string | null } = {},
): Promise<{ ok: true } | { ok: false; message: string }> {
  const result = await payloadPersistReviewInterest({
    postId: draftId,
    interestScore,
    interestRationale,
    interestAiUsed: aiUsed,
    ifUnmodifiedSince: options.ifUnmodifiedSince ?? null,
  });

  if (!result.ok) {
    return { ok: false, message: result.message };
  }

  return { ok: true };
}