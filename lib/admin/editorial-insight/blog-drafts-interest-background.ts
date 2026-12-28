import 'server-only';

import type { BlogDraftReviewItem } from '@/lib/admin/blog-review';
import { scoreAndPersistMissingBlogDraftInterests } from '@/lib/admin/editorial-insight/blog-drafts-list-interest';
import {
  releaseDraftInterestScoring,
  resetDraftInterestScoringInflightForTests,
  tryAcquireDraftInterestScoring,
} from '@/lib/admin/editorial-insight/blog-drafts-interest-inflight';
import {
  draftNeedsLocalAiInterestScore,
  noteBackgroundInterestAttempt,
} from '@/lib/admin/editorial-insight/interest-score-eligibility';

let activeRun: Promise<{ scored: number; persisted: number; failed: number }> | null = null;

/** For tests — clears scheduler state. */
export function resetBackgroundInterestSchedulerForTests(): void {
  resetDraftInterestScoringInflightForTests();
  activeRun = null;
}

/**
 * One background run at a time; skips drafts already being scored.
 */
export function scheduleBackgroundInterestScoring(
  drafts: BlogDraftReviewItem[],
): Promise<{ scored: number; persisted: number; failed: number }> | null {
  const eligible = drafts.filter((row) => draftNeedsLocalAiInterestScore(row));
  if (eligible.length === 0) return null;
  if (activeRun) return activeRun;

  activeRun = scoreAndPersistMissingBlogDraftInterests(eligible, {
    acquireDraft: tryAcquireDraftInterestScoring,
    releaseDraft: releaseDraftInterestScoring,
    onDraftStart: (draft) => noteBackgroundInterestAttempt(draft.id),
  }).finally(() => {
    activeRun = null;
  });

  return activeRun;
}