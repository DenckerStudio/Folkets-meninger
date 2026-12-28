import 'server-only';

import type { BlogDraftReviewItem } from '@/lib/admin/blog-review';
import { payloadPersistReviewInterest } from '@/lib/cms/payload-review-interest';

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

export function draftHasPersistedInterestScore(draft: BlogDraftReviewItem): boolean {
  return typeof draft.interestScore === 'number' && Number.isFinite(draft.interestScore);
}