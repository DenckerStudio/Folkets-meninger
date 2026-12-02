import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computePrApprovalEligibility } from '@/lib/admin/local-ai-hub/pr-approval-eligibility';
import type { GithubPull } from '@/lib/admin/local-ai-hub/github-http';

const openPull: GithubPull = {
  number: 1,
  html_url: 'https://github.com/example/a/pull/1',
  state: 'open',
  merged: false,
  draft: false,
  mergeable: true,
  mergeable_state: 'clean',
  head: { ref: 'feature', sha: 'abc1234' },
};

describe('computePrApprovalEligibility', () => {
  it('blokkerer uten LOCAL-REVIEW PASS på head', () => {
    const result = computePrApprovalEligibility({
      pull: openPull,
      ci: { state: 'success', checks: [], summary: 'OK' },
      localReview: 'unknown',
    });
    assert.equal(result.canApprove, false);
    assert.ok(result.reasons.some((r) => r.includes('LOCAL-REVIEW')));
  });

  it('blokkerer når nyeste kommentar peker på annen head', () => {
    const result = computePrApprovalEligibility({
      pull: openPull,
      ci: { state: 'success', checks: [], summary: 'OK' },
      localReview: 'unknown',
    });
    assert.equal(result.canApprove, false);
  });

  it('blokkerer når CI ikke er grønn', () => {
    const result = computePrApprovalEligibility({
      pull: openPull,
      ci: { state: 'failure', checks: [], summary: 'Feilet' },
      localReview: 'pass',
    });
    assert.equal(result.canApprove, false);
    assert.ok(result.reasons.length > 0);
  });

  it('tillater godkjenning når CI er grønn og LOCAL-REVIEW PASS matcher head', () => {
    const result = computePrApprovalEligibility({
      pull: openPull,
      ci: { state: 'success', checks: [], summary: 'OK' },
      localReview: 'pass',
    });
    assert.equal(result.canApprove, true);
    assert.deepEqual(result.reasons, []);
  });
});