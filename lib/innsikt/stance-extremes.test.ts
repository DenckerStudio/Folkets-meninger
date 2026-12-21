import assert from 'node:assert/strict';
import {
  dominancePercentFromCounts,
  sortMostConsensusIssues,
  sortMostSplitIssues,
  splitScoreFromCounts,
} from '@/lib/innsikt/stance-extremes';

assert.equal(splitScoreFromCounts(5, 5, 10), 0);
assert.equal(splitScoreFromCounts(9, 1, 10), 0.8);

assert.equal(dominancePercentFromCounts(8, 2, 10), 80);

const split = sortMostSplitIssues([
  { issueId: 'a', title: 'A', enig: 9, uenig: 1, engaged: 10 },
  { issueId: 'b', title: 'B', enig: 5, uenig: 5, engaged: 10 },
]);
assert.equal(split[0]?.issueId, 'b');
assert.equal(split[1]?.issueId, 'a');

const consensus = sortMostConsensusIssues([
  { issueId: 'a', title: 'A', enig: 6, uenig: 4, engaged: 10 },
  { issueId: 'b', title: 'B', enig: 9, uenig: 1, engaged: 10 },
]);
assert.equal(consensus[0]?.issueId, 'b');
assert.equal(consensus[0]?.dominancePercent, 90);

console.log('lib/innsikt/stance-extremes.test.ts: ok');