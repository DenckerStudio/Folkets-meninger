import assert from 'node:assert/strict';
import {
  AI_SUMMARY_ATTEMPT_BACKOFF_MS,
  AI_SUMMARY_MAX_GENERATION_ATTEMPTS,
  isAiSummaryAttemptBackoffEligible,
  isAiSummaryGenerationQueueEligible,
  isAiSummaryRegenerationQueueEligible,
} from './retry-pending-eligibility';

const nowMs = Date.parse('2026-12-01T12:00:00.000Z');

assert.equal(AI_SUMMARY_MAX_GENERATION_ATTEMPTS, 5);
assert.equal(AI_SUMMARY_ATTEMPT_BACKOFF_MS, 15 * 60 * 1000);

assert.equal(isAiSummaryGenerationQueueEligible(0, null, nowMs), true);
assert.equal(isAiSummaryGenerationQueueEligible(4, null, nowMs), true);
assert.equal(isAiSummaryGenerationQueueEligible(5, null, nowMs), false);
assert.equal(isAiSummaryGenerationQueueEligible(99, null, nowMs), false);

const recent = new Date(nowMs - 5 * 60 * 1000).toISOString();
const cooled = new Date(nowMs - AI_SUMMARY_ATTEMPT_BACKOFF_MS).toISOString();

assert.equal(isAiSummaryAttemptBackoffEligible(null, nowMs), true);
assert.equal(isAiSummaryAttemptBackoffEligible(recent, nowMs), false);
assert.equal(isAiSummaryAttemptBackoffEligible(cooled, nowMs), true);

assert.equal(isAiSummaryGenerationQueueEligible(2, recent, nowMs), false);
assert.equal(isAiSummaryGenerationQueueEligible(2, cooled, nowMs), true);
assert.equal(isAiSummaryGenerationQueueEligible(5, cooled, nowMs), false);

assert.equal(isAiSummaryRegenerationQueueEligible(4, cooled, nowMs), true);
assert.equal(isAiSummaryRegenerationQueueEligible(5, cooled, nowMs), false);

console.log('retry-pending-eligibility.test.ts: ok');