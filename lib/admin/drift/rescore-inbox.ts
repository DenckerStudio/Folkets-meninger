import 'server-only';

import { enrichBlogDraftsWithInterestScores } from '@/lib/admin/editorial-insight/interest-score';
import { listBlogDraftsForReview } from '@/lib/admin/blog-review';
import { isCmsConfigured } from '@/lib/cms/payload-client';

export type DriftRescoreInboxResult =
  | { ok: false; status: number; message: string }
  | { ok: true; scoredCount: number; usedLocalAiCount: number };

export async function rescoreEditorialInboxWithLocalAi(): Promise<DriftRescoreInboxResult> {
  if (!isCmsConfigured()) {
    return { ok: false, status: 503, message: 'CMS er ikke konfigurert — ingen bloggutkast å score.' };
  }

  const drafts = await listBlogDraftsForReview(40, { includeAvvist: false });
  if (drafts.length === 0) {
    return { ok: true, scoredCount: 0, usedLocalAiCount: 0 };
  }

  const scored = await enrichBlogDraftsWithInterestScores(drafts, { skipAi: false });
  const usedLocalAiCount = scored.length;
  return {
    ok: true,
    scoredCount: scored.length,
    usedLocalAiCount,
  };
}