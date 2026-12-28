import type { BlogDraftReviewItem } from '@/lib/admin/blog-review';
import { draftNeedsLocalAiInterestScore } from '@/lib/admin/editorial-insight/interest-score-eligibility';

const draftsInFlight = new Set<string>();

export function isDraftInterestScoringInFlight(draftId: string): boolean {
  return draftsInFlight.has(draftId);
}

export function tryAcquireDraftInterestScoring(draftId: string): boolean {
  if (draftsInFlight.has(draftId)) return false;
  draftsInFlight.add(draftId);
  return true;
}

export function releaseDraftInterestScoring(draftId: string): void {
  draftsInFlight.delete(draftId);
}

export function resetDraftInterestScoringInflightForTests(): void {
  draftsInFlight.clear();
}

/**
 * Picks up to `maxDrafts` eligible drafts and marks only those in flight (slice before acquire).
 */
export function buildBackgroundInterestTargets(
  drafts: BlogDraftReviewItem[],
  maxDrafts: number,
  acquireDraft: (draftId: string) => boolean = tryAcquireDraftInterestScoring,
): BlogDraftReviewItem[] {
  const eligible = drafts.filter((row) => draftNeedsLocalAiInterestScore(row));
  const candidates = eligible.slice(0, maxDrafts);
  const targets: BlogDraftReviewItem[] = [];
  for (const row of candidates) {
    if (!acquireDraft(row.id)) continue;
    targets.push(row);
  }
  return targets;
}

export function releaseBackgroundInterestTargets(targets: BlogDraftReviewItem[]): void {
  for (const row of targets) releaseDraftInterestScoring(row.id);
}