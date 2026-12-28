import type { BlogDraftReviewItem } from '@/lib/admin/blog-review';
import {
  computeDeterministicInterestScore,
  buildDeterministicRationale,
  type InterestScoreSharedContext,
} from '@/lib/admin/editorial-insight/interest-score-deterministic';

export function attachDeterministicInterestScores(
  drafts: BlogDraftReviewItem[],
  context: InterestScoreSharedContext,
): Array<BlogDraftReviewItem & { interestScore: number; interestRationale: string }> {
  return drafts.map((draft) => {
    const deterministic = computeDeterministicInterestScore(draft, context);
    return {
      ...draft,
      interestScore: deterministic.score,
      interestRationale: buildDeterministicRationale(deterministic.factors, deterministic.matchPaths),
    };
  });
}