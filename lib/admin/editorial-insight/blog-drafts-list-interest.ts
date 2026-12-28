import 'server-only';

import type { BlogDraftReviewItem } from '@/lib/admin/blog-review';
import {
  computeDeterministicInterestScore,
  buildDeterministicRationale,
} from '@/lib/admin/editorial-insight/interest-score-deterministic';
import {
  loadInterestScoreSharedContext,
  scoreBlogDraftInterest,
  sortBlogDraftsByInterest,
} from '@/lib/admin/editorial-insight/interest-score';
import { clearBackgroundInterestAttempts } from '@/lib/admin/editorial-insight/interest-score-eligibility';
import {
  buildBackgroundInterestTargets,
  releaseBackgroundInterestTargets,
} from '@/lib/admin/editorial-insight/blog-drafts-interest-inflight';
import { persistBlogDraftInterestScore } from '@/lib/admin/editorial-insight/persist-interest-score';

const DEFAULT_BG_MAX_DRAFTS = 10;
const DEFAULT_BG_BUDGET_MS = 28_000;
const DEFAULT_BG_CONCURRENCY = 2;

export async function preparePendingBlogDraftsForList(
  rawDrafts: BlogDraftReviewItem[],
  sort: 'interest' | '-updatedAt',
): Promise<BlogDraftReviewItem[]> {
  const context = await loadInterestScoreSharedContext();
  const withScores = rawDrafts.map((draft) => {
    if (typeof draft.interestScore === 'number' && Number.isFinite(draft.interestScore)) {
      return {
        ...draft,
        interestScore: Math.trunc(draft.interestScore),
        interestRationale: draft.interestRationale ?? '',
      };
    }
    const deterministic = computeDeterministicInterestScore(draft, context);
    return {
      ...draft,
      interestScore: deterministic.score,
      interestRationale: buildDeterministicRationale(deterministic.factors, deterministic.matchPaths),
    };
  });
  return sortBlogDraftsByInterest(withScores, sort);
}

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

/**
 * Scores and persists interest for drafts missing a saved score (bounded, for after()).
 */
type ScorePersistOptions = {
  maxDrafts?: number;
  budgetMs?: number;
  concurrency?: number;
  acquireDraft?: (draftId: string) => boolean;
  releaseDraft?: (draftId: string) => void;
  onDraftStart?: (draft: BlogDraftReviewItem) => void;
};

export async function scoreAndPersistMissingBlogDraftInterests(
  drafts: BlogDraftReviewItem[],
  options: ScorePersistOptions = {},
): Promise<{ scored: number; persisted: number; failed: number }> {
  const maxDrafts = options.maxDrafts ?? DEFAULT_BG_MAX_DRAFTS;
  const budgetMs = options.budgetMs ?? DEFAULT_BG_BUDGET_MS;
  const concurrency = options.concurrency ?? DEFAULT_BG_CONCURRENCY;
  const acquire = options.acquireDraft ?? ((id: string) => {
    void id;
    return true;
  });
  const targets = buildBackgroundInterestTargets(drafts, maxDrafts, acquire);

  if (targets.length === 0) {
    return { scored: 0, persisted: 0, failed: 0 };
  }

  const releaseTargets = () => {
    if (options.releaseDraft) {
      for (const row of targets) options.releaseDraft(row.id);
    } else {
      releaseBackgroundInterestTargets(targets);
    }
  };

  try {
    const deadline = Date.now() + budgetMs;
    const context = await loadInterestScoreSharedContext();

    let scored = 0;
    let persisted = 0;
    let failed = 0;

    await mapWithConcurrency(targets, concurrency, async (draft) => {
      if (Date.now() >= deadline) return;
      options.onDraftStart?.(draft);
      scored += 1;
      const result = await scoreBlogDraftInterest(draft, context);
      const saved = await persistBlogDraftInterestScore(
        draft.id,
        result.interestScore,
        result.rationale,
        result.aiUsed,
        { ifUnmodifiedSince: draft.updatedAt },
      );
      if (saved.ok) {
        persisted += 1;
        if (result.aiUsed) clearBackgroundInterestAttempts(draft.id);
      } else failed += 1;
    });

    return { scored, persisted, failed };
  } finally {
    releaseTargets();
  }
}