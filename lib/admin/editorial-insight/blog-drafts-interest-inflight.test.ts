import assert from 'node:assert/strict';
import type { BlogDraftReviewItem } from '@/lib/admin/blog-review';
import {
  buildBackgroundInterestTargets,
  isDraftInterestScoringInFlight,
  releaseBackgroundInterestTargets,
  resetDraftInterestScoringInflightForTests,
} from '@/lib/admin/editorial-insight/blog-drafts-interest-inflight';

function draft(id: string): BlogDraftReviewItem {
  return {
    id,
    slug: id,
    title: id,
    excerpt: 'e',
    bodyMarkdown: '',
    sources: [],
    reviewState: 'til_vurdering',
    factReceipt: null,
    createdAt: null,
    updatedAt: null,
    expiredAt: null,
    restoredAt: null,
    payloadAdminUrl: null,
    categorySlug: null,
    argumentMap: null,
    isMilestone: false,
  };
}

resetDraftInterestScoringInflightForTests();

const fifteen = Array.from({ length: 15 }, (_, i) => draft(`d${i + 1}`));

const run1 = buildBackgroundInterestTargets(fifteen, 10);
assert.equal(run1.length, 10);
assert.equal(run1[0]?.id, 'd1');
assert.equal(run1[9]?.id, 'd10');
assert.equal(isDraftInterestScoringInFlight('d11'), false);
assert.equal(isDraftInterestScoringInFlight('d40'), false);

function simulateBackgroundRun(all: BlogDraftReviewItem[], maxDrafts: number): string[] {
  const targets = buildBackgroundInterestTargets(all, maxDrafts);
  try {
    return targets.map((row) => row.id);
  } finally {
    releaseBackgroundInterestTargets(targets);
  }
}

function markAiScored(draft: BlogDraftReviewItem): BlogDraftReviewItem {
  return { ...draft, interestScore: 55, interestAiUsed: true };
}

resetDraftInterestScoringInflightForTests();
const run1Ids = simulateBackgroundRun(fifteen, 10);
assert.equal(run1Ids.length, 10);
assert.ok(!isDraftInterestScoringInFlight('d11'));

const afterFirstRun = fifteen.map((row) =>
  run1Ids.includes(row.id) ? markAiScored(row) : row,
);
const run2Ids = simulateBackgroundRun(afterFirstRun, 10);
assert.equal(run2Ids.length, 5);
assert.deepEqual(run2Ids, ['d11', 'd12', 'd13', 'd14', 'd15']);
assert.ok(!isDraftInterestScoringInFlight('d15'));

console.log('lib/admin/editorial-insight/blog-drafts-interest-inflight.test.ts: ok');