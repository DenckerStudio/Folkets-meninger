import type { BlogDraftReviewItem } from '@/lib/admin/blog-review';

export const MAX_BACKGROUND_AI_INTEREST_ATTEMPTS = 3;

const backgroundInterestAttempts = new Map<string, number>();

export function noteBackgroundInterestAttempt(draftId: string): void {
  backgroundInterestAttempts.set(draftId, (backgroundInterestAttempts.get(draftId) ?? 0) + 1);
}

export function getBackgroundInterestAttempts(draftId: string): number {
  return backgroundInterestAttempts.get(draftId) ?? 0;
}

export function clearBackgroundInterestAttempts(draftId: string): void {
  backgroundInterestAttempts.delete(draftId);
}

/** For tests — resets in-memory attempt counters. */
export function resetBackgroundInterestAttemptsForTests(): void {
  backgroundInterestAttempts.clear();
}

export function draftHasPersistedInterestScore(draft: BlogDraftReviewItem): boolean {
  return typeof draft.interestScore === 'number' && Number.isFinite(draft.interestScore);
}

/**
 * Drafts without a saved score, or with a persisted non-AI score, may be scored locally in the background.
 */
export function draftNeedsLocalAiInterestScore(draft: BlogDraftReviewItem): boolean {
  if (getBackgroundInterestAttempts(draft.id) >= MAX_BACKGROUND_AI_INTEREST_ATTEMPTS) {
    return false;
  }
  if (!draftHasPersistedInterestScore(draft)) return true;
  return draft.interestAiUsed !== true;
}