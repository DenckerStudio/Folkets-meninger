import 'server-only';

import {
  loadInterestScoreSharedContext,
  scoreBlogDraftInterest,
} from '@/lib/admin/editorial-insight/interest-score';
import { persistBlogDraftInterestScore } from '@/lib/admin/editorial-insight/persist-interest-score';
import { listBlogDraftsForReview } from '@/lib/admin/blog-review';
import { isCmsConfigured } from '@/lib/cms/payload-client';

const MAX_DRAFTS_PER_RUN = 12;
const PARALLEL_SCORES = 3;

export type DriftRescoreInboxResult =
  | { ok: false; status: number; message: string }
  | {
      ok: true;
      scoredCount: number;
      usedLocalAiCount: number;
      persistedCount: number;
      failedCount: number;
    };

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  let index = 0;
  async function worker() {
    while (index < items.length) {
      const current = index;
      index += 1;
      results[current] = await fn(items[current]!);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
  return results;
}

export async function rescoreEditorialInboxWithLocalAi(): Promise<DriftRescoreInboxResult> {
  if (!isCmsConfigured()) {
    return { ok: false, status: 503, message: 'CMS er ikke konfigurert — ingen bloggutkast å score.' };
  }

  const drafts = await listBlogDraftsForReview(MAX_DRAFTS_PER_RUN, { includeAvvist: false });
  if (drafts.length === 0) {
    return { ok: true, scoredCount: 0, usedLocalAiCount: 0, persistedCount: 0, failedCount: 0 };
  }

  const context = await loadInterestScoreSharedContext();

  const scored = await mapWithConcurrency(drafts, PARALLEL_SCORES, async (draft) => {
    const result = await scoreBlogDraftInterest(draft, context);
    return { draft, result };
  });

  let usedLocalAiCount = 0;
  let persistedCount = 0;
  let failedCount = 0;

  for (const row of scored) {
    if (row.result.aiUsed) usedLocalAiCount += 1;
    const persisted = await persistBlogDraftInterestScore(
      row.draft.id,
      row.result.interestScore,
      row.result.rationale,
      row.result.aiUsed,
      { ifUnmodifiedSince: row.draft.updatedAt },
    );
    if (persisted.ok) persistedCount += 1;
    else failedCount += 1;
  }

  if (scored.length > 0 && persistedCount === 0) {
    return {
      ok: false,
      status: 502,
      message: 'Kunne ikke lagre interessscore i CMS for noen utkast.',
    };
  }

  return {
    ok: true,
    scoredCount: scored.length,
    usedLocalAiCount,
    persistedCount,
    failedCount,
  };
}