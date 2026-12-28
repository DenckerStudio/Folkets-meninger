import assert from 'node:assert/strict';
import type { BlogDraftReviewItem } from '@/lib/admin/blog-review';
import {
  draftNeedsLocalAiInterestScore,
  MAX_BACKGROUND_AI_INTEREST_ATTEMPTS,
  noteBackgroundInterestAttempt,
  resetBackgroundInterestAttemptsForTests,
} from '@/lib/admin/editorial-insight/interest-score-eligibility';

const base: BlogDraftReviewItem = {
  id: 'd1',
  slug: 's',
  title: 'T',
  excerpt: 'E',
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

resetBackgroundInterestAttemptsForTests();
assert.equal(draftNeedsLocalAiInterestScore(base), true);

const persistedDet = { ...base, interestScore: 40, interestAiUsed: false as const };
assert.equal(draftNeedsLocalAiInterestScore(persistedDet), true);

const persistedAi = { ...base, interestScore: 40, interestAiUsed: true as const };
assert.equal(draftNeedsLocalAiInterestScore(persistedAi), false);

for (let i = 0; i < MAX_BACKGROUND_AI_INTEREST_ATTEMPTS; i++) {
  noteBackgroundInterestAttempt(base.id);
}
assert.equal(draftNeedsLocalAiInterestScore(base), false);

resetBackgroundInterestAttemptsForTests();
console.log('lib/admin/editorial-insight/persist-interest-score.test.ts: ok');