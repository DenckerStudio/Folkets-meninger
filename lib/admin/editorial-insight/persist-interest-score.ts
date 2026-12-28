import 'server-only';

import type { BlogDraftReviewItem } from '@/lib/admin/blog-review';
import { payloadPatchPost } from '@/lib/cms/payload-update';

export async function persistBlogDraftInterestScore(
  draftId: string,
  interestScore: number,
  interestRationale: string,
  aiUsed: boolean,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const scoredAt = new Date().toISOString();
  const result = await payloadPatchPost(
    draftId,
    {
      review: {
        interestScore,
        interestRationale: interestRationale.slice(0, 4000),
        interestScoredAt: scoredAt,
        interestAiUsed: aiUsed,
      },
    },
    null,
    { draft: true },
  );

  if (!result.ok) {
    return { ok: false, message: result.error };
  }

  return { ok: true };
}

export function draftHasPersistedInterestScore(draft: BlogDraftReviewItem): boolean {
  return typeof draft.interestScore === 'number' && Number.isFinite(draft.interestScore);
}