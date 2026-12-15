import assert from 'node:assert/strict';
import { DEFAULT_POLL_THRESHOLD_CONFIG } from '@/lib/polls/threshold/config';
import {
  assembleTopicSignals,
  buildDistinctSourceKeys,
  computeGrowthActivities,
} from '@/lib/polls/threshold/signals';

const nowMs = Date.parse('2026-12-15T12:00:00.000Z');

const keys = buildDistinctSourceKeys({
  redditInWindow: [{ id: 'r1' } as never],
  actionInWindow: [{ id: 's1', url_canonical: 'https://example.com/a', signal_only: false } as never],
  externalInWindow: [
    {
      kind: 'rss_headline',
      external_id: 'rss-1',
    } as never,
  ],
  opinionsInWindow: [{ id: 'o1' } as never],
  userWeight: 3,
  redditWeight: 1,
  actionWeight: 1,
  externalWeight: 1,
});
assert.equal(keys.length, 4);

const growth = computeGrowthActivities(
  [
    {
      id: '1',
      score: 10,
      num_comments: 5,
      ai_relevance: 4,
      contention: 1,
      last_seen_at: '2026-12-14T10:00:00.000Z',
    },
    {
      id: '2',
      score: 2,
      num_comments: 1,
      ai_relevance: 3,
      contention: 1,
      last_seen_at: '2026-11-20T10:00:00.000Z',
    },
  ],
  [],
  nowMs,
  DEFAULT_POLL_THRESHOLD_CONFIG,
);
assert.ok(growth.recent > 0);

const signals = assembleTopicSignals({
  redditRows: [
    {
      id: '1',
      score: 100,
      num_comments: 40,
      ai_relevance: 4,
      contention: 2,
      last_seen_at: '2026-12-14T10:00:00.000Z',
    },
    {
      id: '2',
      score: 80,
      num_comments: 20,
      ai_relevance: 5,
      contention: 1,
      last_seen_at: '2026-12-13T10:00:00.000Z',
    },
    {
      id: '3',
      score: 60,
      num_comments: 15,
      ai_relevance: 4,
      contention: 1,
      last_seen_at: '2026-12-12T10:00:00.000Z',
    },
  ],
  actionRows: [],
  externalRows: [],
  opinionsInWindow: [],
  hasBlockingPoll: false,
  recentlyClosedPoll: false,
  stortingetIssueInTreatment: false,
  openHearingOnIssue: false,
  nowMs,
  config: DEFAULT_POLL_THRESHOLD_CONFIG,
  breadthWindowDays: 14,
});
assert.equal(signals.distinctSourceKeys.length, 3);
assert.ok((signals.averageRelevance ?? 0) >= 4);

console.log('lib/polls/threshold/signals.test.ts ok');