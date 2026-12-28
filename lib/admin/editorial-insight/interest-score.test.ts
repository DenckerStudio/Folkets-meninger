import assert from 'node:assert/strict';
import {
  computeDeterministicInterestScore,
  sortBlogDraftsByInterest,
  type InterestScoreSharedContext,
} from '@/lib/admin/editorial-insight/interest-score-deterministic';
import type { BlogDraftReviewItem } from '@/lib/admin/blog-review';

const context: InterestScoreSharedContext = {
  rybbitGrowthPct: 24,
  topPaths: [{ path: '/blogg/klima', views: 120 }],
  searchHits: [{ keyword: 'klima', hits: 15 }],
  readerSignals: [
    { id: 's1', source: 'innspill', label: 'Hva skjer med klimapolitikken?', hits: 1 },
  ],
  recentBlogTitleTokens: new Set(['økonomi']),
  pollIssueIds: new Set(['103102']),
  engagement: { innspillCount: 3, pollCount: 10 },
};

const draft: BlogDraftReviewItem = {
  id: '1',
  slug: 'klima-uttalelse',
  title: 'Klima og Stortinget',
  excerpt: 'Ny vurdering av klimapolitikk',
  bodyMarkdown: '',
  sources: [],
  reviewState: 'til_vurdering',
  factReceipt: null,
  createdAt: '2026-06-01T10:00:00.000Z',
  updatedAt: '2026-06-17T10:00:00.000Z',
  expiredAt: null,
  restoredAt: null,
  payloadAdminUrl: null,
  categorySlug: null,
  isMilestone: false,
  argumentMap: null,
};

const scored = computeDeterministicInterestScore(draft, context);
assert.ok(scored.score >= 20 && scored.score <= 100);

const sorted = sortBlogDraftsByInterest(
  [
    { ...draft, interestScore: 40, updatedAt: '2026-06-01T10:00:00.000Z' },
    { ...draft, id: '2', interestScore: 80, updatedAt: '2026-06-02T10:00:00.000Z' },
  ],
  'interest',
);
assert.equal(sorted[0]?.id, '2');

console.log('lib/admin/editorial-insight/interest-score.test.ts: ok');