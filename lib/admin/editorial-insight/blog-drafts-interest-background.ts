import 'server-only';

import type { BlogDraftReviewItem } from '@/lib/admin/blog-review';
import { scoreAndPersistMissingBlogDraftInterests } from '@/lib/admin/editorial-insight/blog-drafts-list-interest';
import {
  draftNeedsLocalAiInterestScore,
  noteBackgroundInterestAttempt,
} from '@/lib/admin/editorial-insight/interest-score-eligibility';

const draftsInFlight = new Set<string>();
let activeRun: Promise<{ scored: number; persisted: number; failed: number }> | null = null;

function tryAcquireDraft(draftId: string): boolean {
  if (draftsInFlight.has(draftId)) return false;
  draftsInFlight.add(draftId);
  return true;
}

function releaseDraft(draftId: string): void {
  draftsInFlight.delete(draftId);
}

/** For tests — clears scheduler state. */
export function resetBackgroundInterestSchedulerForTests(): void {
  draftsInFlight.clear();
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
    acquireDraft: tryAcquireDraft,
    releaseDraft,
    onDraftStart: (draft) => noteBackgroundInterestAttempt(draft.id),
  }).finally(() => {
    activeRun = null;
  });

  return activeRun;
}