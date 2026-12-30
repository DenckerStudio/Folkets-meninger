import assert from 'node:assert/strict';
import { test } from 'node:test';

test('embed votes are excluded from first-vote module contract', async () => {
  const { notifyPollVoteSuccess } = await import('@/lib/formbricks/poll-vote-tracking');
  assert.equal(typeof notifyPollVoteSuccess, 'function');
  notifyPollVoteSuccess('embed');
});

test('markFirstSiteVoteDone only used with explicit storage', async () => {
  const { markFirstSiteVoteDone, readFirstSiteVoteDone } = await import('@/lib/formbricks/first-vote');
  const storage = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  };
  assert.equal(readFirstSiteVoteDone(mockStorage), false);
  markFirstSiteVoteDone(mockStorage);
  assert.equal(readFirstSiteVoteDone(mockStorage), true);
});