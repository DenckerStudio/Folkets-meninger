import assert from 'node:assert/strict';
import { evaluateFreshness } from '@/lib/freshness/evaluate';
import { mergeLatestUserOpinionAt } from '@/lib/freshness/latest-opinion';
import { MS_PER_DAY } from '@/lib/freshness/time';
import { researchTopicDedicatedIssueId } from '@/lib/sak/research-topic-dedicated-issue';

const now = new Date('2026-12-15T12:00:00.000Z');

assert.equal(
  mergeLatestUserOpinionAt('2026-12-10T10:00:00+00:00', '2026-11-01T10:00:00+00:00'),
  '2026-12-10T10:00:00+00:00',
);

assert.equal(
  mergeLatestUserOpinionAt(null, '2026-11-15T10:00:00+00:00'),
  '2026-11-15T10:00:00+00:00',
);

const dedicatedId = researchTopicDedicatedIssueId('11111111-1111-4111-8111-111111111111');
assert.equal(dedicatedId.startsWith('research-topic:'), true);

const staleMs = now.getTime() - 120 * MS_PER_DAY;
const recentStance = new Date(now.getTime() - 2 * MS_PER_DAY).toISOString();
const decision = evaluateFreshness(
  {
    last_activity_at: new Date(staleMs).toISOString(),
    latest_opinion_at: recentStance,
  },
  now,
);
assert.equal(decision.allowed, true);
assert.equal(decision.reason, 'exception_recent_opinion');

console.log('lib/freshness/latest-opinion.test.ts ok');