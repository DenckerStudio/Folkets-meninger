import assert from 'node:assert/strict';
import {
  aggregateResearchTopicSeriousnessScore,
  computeResearchSignalSeriousnessScore,
  SERIOUSNESS_CONTENTION_CAP,
  SERIOUSNESS_SCORE_SCALE,
} from '@/lib/research/seriousness-score';

const zeroScore = computeResearchSignalSeriousnessScore({
  score: 0,
  contention: 0,
  relevance: 1,
});
assert.equal(zeroScore >= 0 && zeroScore <= 100, true);
assert.ok(zeroScore < 50, `expected low score at 0 poeng, got ${zeroScore}`);

const noRelevance = computeResearchSignalSeriousnessScore({
  score: 500,
  contention: 0.5,
  relevance: null,
});
const withRelevance = computeResearchSignalSeriousnessScore({
  score: 500,
  contention: 0.5,
  relevance: 3,
});
assert.equal(noRelevance, withRelevance);

const extremeScore = computeResearchSignalSeriousnessScore({
  score: 1_000_000,
  contention: 0.2,
  relevance: 5,
});
const cappedRef = computeResearchSignalSeriousnessScore({
  score: SERIOUSNESS_SCORE_SCALE,
  contention: 0.2,
  relevance: 5,
});
assert.equal(extremeScore, cappedRef);

const extremeContention = computeResearchSignalSeriousnessScore({
  score: 100,
  contention: SERIOUSNESS_CONTENTION_CAP * 20,
  relevance: 4,
});
const cappedContention = computeResearchSignalSeriousnessScore({
  score: 100,
  contention: SERIOUSNESS_CONTENTION_CAP,
  relevance: 4,
});
assert.equal(extremeContention, cappedContention);

assert.equal(aggregateResearchTopicSeriousnessScore([]), 0);
assert.equal(
  aggregateResearchTopicSeriousnessScore([20, 40]),
  30,
);

console.log('lib/research/seriousness-score.test.ts: ok');