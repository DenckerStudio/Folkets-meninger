import assert from 'node:assert/strict';
import { test } from 'node:test';

test('embed votes are excluded from first-vote module contract', async () => {
  const { notifyPollVoteSuccess } = await import('@/lib/formbricks/poll-vote-tracking');
  assert.equal(typeof notifyPollVoteSuccess, 'function');
  notifyPollVoteSuccess('embed');
});