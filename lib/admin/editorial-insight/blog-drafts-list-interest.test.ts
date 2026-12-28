import assert from 'node:assert/strict';
import { attachDeterministicInterestScores } from '@/lib/admin/editorial-insight/blog-drafts-interest-deterministic';
import type { BlogDraftReviewItem } from '@/lib/admin/blog-review';

const sample: BlogDraftReviewItem = {
  id: '1',
  slug: 'test',
  title: 'Test',
  excerpt: 'Kort',
  bodyMarkdown: 'Innhold',
  sources: [],
  reviewState: 'til_vurdering',
  factReceipt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  expiredAt: null,
  restoredAt: null,
  payloadAdminUrl: null,
  categorySlug: null,
  argumentMap: null,
  isMilestone: false,
};

const context = {
  rybbitGrowthPct: null,
  topPaths: [],
  searchHits: [],
  readerSignals: [],
  recentBlogTitleTokens: new Set<string>(),
  pollIssueIds: new Set<string>(),
  engagement: { innspillCount: 0, pollCount: 0 },
};

const scored = attachDeterministicInterestScores([sample], context);
assert.equal(typeof scored[0]?.interestScore, 'number');
assert.ok(scored[0]!.interestRationale.length > 0);

console.log('lib/admin/editorial-insight/blog-drafts-list-interest.test.ts: ok');