import assert from 'node:assert/strict';
import {
  shouldNotCachePartikartetBase,
} from '@/lib/partikartet/cache-policy';
import { createPartikartetVoteFetchStats } from '@/lib/partikartet/vote-fetch';

function statsWithFailures(failures: number, attempts = failures) {
  const stats = createPartikartetVoteFetchStats();
  stats.sakVoteringerAttempts = attempts;
  stats.sakVoteringerFailures = failures;
  return stats;
}

assert.equal(
  shouldNotCachePartikartetBase({
    issuesScanned: 48,
    voteringsEvaluated: 0,
    issuesWithVoteSignal: 40,
    upstream: statsWithFailures(12, 48),
  }),
  true,
  'zero records with upstream failures must not cache',
);

assert.equal(
  shouldNotCachePartikartetBase({
    issuesScanned: 48,
    voteringsEvaluated: 30,
    issuesWithVoteSignal: 40,
    upstream: statsWithFailures(2, 96),
  }),
  false,
  'healthy majority success should cache',
);

assert.equal(
  shouldNotCachePartikartetBase({
    issuesScanned: 10,
    voteringsEvaluated: 1,
    issuesWithVoteSignal: 8,
    upstream: statsWithFailures(9, 10),
  }),
  true,
  'high failure ratio should not cache',
);

assert.equal(
  shouldNotCachePartikartetBase({
    issuesScanned: 0,
    voteringsEvaluated: 0,
    issuesWithVoteSignal: 0,
    upstream: createPartikartetVoteFetchStats(),
  }),
  false,
  'empty scan is not a poisoning case',
);

console.log('lib/partikartet/cache-policy.test.ts ok');