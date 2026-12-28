import 'server-only';

import type { BlogDraftReviewItem } from '@/lib/admin/blog-review';
import { getCmsAgentKey } from '@/lib/cms/payload-client';
import { payloadGetPostById } from '@/lib/cms/payload-get-post';
import { payloadPatchPost } from '@/lib/cms/payload-update';

export async function persistBlogDraftInterestScore(
  draftId: string,
  interestScore: number,
  interestRationale: string,
  aiUsed: boolean,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const apiKey = getCmsAgentKey();
  const current = await payloadGetPostById(draftId, { draft: true, apiKey });
  if (!current.ok) {
    return { ok: false, message: current.error };
  }

  const existingReview =
    current.doc.review && typeof current.doc.review === 'object' ? { ...current.doc.review } : {};

  const scoredAt = new Date().toISOString();
  const result = await payloadPatchPost(
    draftId,
    {
      review: {
        ...existingReview,
        interestScore,
        interestRationale: interestRationale.slice(0, 4000),
        interestScoredAt: scoredAt,
        interestAiUsed: aiUsed,
      },
    },
    apiKey,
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