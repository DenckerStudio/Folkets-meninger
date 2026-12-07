import assert from 'node:assert/strict';
import {
  avstemningListSectionForPoll,
  groupAvstemningPolls,
  isAvstemningActionPoll,
} from '@/lib/polls/avstemning-list-grouping';
import type { PollRecord } from '@/lib/polls/types';

const NOW = Date.parse('2026-10-20T12:00:00.000Z');

function basePoll(overrides: Partial<PollRecord> = {}): PollRecord {
  return {
    id: overrides.id ?? 'poll-1',
    track: 'stortinget',
    status: 'open',
    title: 'Test',
    neutralSummary: '',
    sourceUrls: [],
    stortingetIssueId: null,
    citizenInitiativeId: null,
    opensAt: null,
    closesAt: new Date(NOW + 86_400_000).toISOString(),
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    expiredAt: null,
    restoredAt: null,
    generationMetadata: {},
    ...overrides,
  };
}

assert.equal(isAvstemningActionPoll({ generationMetadata: {} }), false);
assert.equal(
  isAvstemningActionPoll({ generationMetadata: { origin: 'action_capture' } }),
  true,
);
assert.equal(
  isAvstemningActionPoll({ generationMetadata: { action_key: 'boikott-tv' } }),
  true,
);

const openPoll = basePoll({ id: 'open' });
const closedPoll = basePoll({
  id: 'closed',
  status: 'closed',
  closesAt: new Date(NOW - 86_400_000).toISOString(),
});
const actionPoll = basePoll({
  id: 'action',
  generationMetadata: { origin: 'action_capture' },
});

assert.equal(avstemningListSectionForPoll(openPoll, NOW), 'open');
assert.equal(avstemningListSectionForPoll(closedPoll, NOW), 'closed');
assert.equal(avstemningListSectionForPoll(actionPoll, NOW), 'action');

const grouped = groupAvstemningPolls(
  [openPoll, closedPoll, actionPoll, basePoll({ id: 'open-2' })],
  NOW,
);
assert.deepEqual(
  grouped.open.map((p) => p.id),
  ['open', 'open-2'],
);
assert.deepEqual(
  grouped.closed.map((p) => p.id),
  ['closed'],
);
assert.deepEqual(
  grouped.actions.map((p) => p.id),
  ['action'],
);

console.log('lib/polls/avstemning-list-grouping.test.ts: ok');