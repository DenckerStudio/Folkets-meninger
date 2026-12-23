import assert from 'node:assert/strict';
import {
  allComparableVotesAgree,
  computeGroupAgreement,
  isComparableVote,
  SAMMENLIGN_MIN_COMPARABLE_PERCENT,
  votesAreComparable,
} from '@/lib/sammenlign/agreement';

assert.equal(isComparableVote('for'), true);
assert.equal(isComparableVote('mot'), true);
assert.equal(isComparableVote('ikke_tilstede'), false);

assert.equal(votesAreComparable(['for', 'mot']), true);
assert.equal(votesAreComparable(['for', 'ikke_tilstede']), false);

assert.equal(allComparableVotesAgree(['for', 'for']), true);
assert.equal(allComparableVotesAgree(['for', 'mot']), false);

const few = computeGroupAgreement(SAMMENLIGN_MIN_COMPARABLE_PERCENT - 1, 2);
assert.equal(few.agreementPercent, null);
assert.equal(few.comparable, SAMMENLIGN_MIN_COMPARABLE_PERCENT - 1);

const enough = computeGroupAgreement(10, 7);
assert.equal(enough.agreementPercent, 70);

console.log('lib/sammenlign/agreement.test.ts ok');