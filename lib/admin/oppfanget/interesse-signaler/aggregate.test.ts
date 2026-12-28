import assert from 'node:assert/strict';
import {
  aggregateInteresseSignaler,
  isInteresseSnapshotStale,
} from '@/lib/admin/oppfanget/interesse-signaler/aggregate';
import type { InteresseAggregatRow } from '@/lib/admin/oppfanget/interesse-signaler/types';

const formatOslo = (iso: string) => `oslo:${iso}`;

function topicRow(overrides: Partial<InteresseAggregatRow>): InteresseAggregatRow {
  return {
    n8nId: '1',
    createdAt: null,
    updatedAt: null,
    runKey: '2026-12-28T22:07',
    runAt: '2026-12-28T22:07:15.278Z',
    kind: 'topic',
    topic: 'Politikk/partier/valg',
    blueskyPosts: 46,
    blueskyEngagement: 444,
    newsItems: 2,
    newsSources: 2,
    interestScore: 60,
    aiGroup: 'Politikk/partier/valg',
    aiOk: true,
    rank: 1,
    windowHours: 48,
    signalNote: 'Interessesignal, ikke offentlig mening',
    ...overrides,
  };
}

const latestRunAt = '2026-12-28T22:07:15.278Z';
const priorRunAt = '2026-12-27T22:10:00.000Z';

const latestRows: InteresseAggregatRow[] = [
  topicRow({ rank: 1, interestScore: 60, topic: 'Politikk/partier/valg' }),
  topicRow({
    rank: 2,
    topic: 'Bolig',
    interestScore: 40,
    blueskyPosts: 10,
    blueskyEngagement: 80,
    newsItems: 1,
    newsSources: 1,
  }),
  {
    ...topicRow({ kind: 'ai_group', topic: 'Politikk/partier/valg', rank: null }),
    blueskyPosts: 46,
    aiGroup: 'Politikk/partier/valg; Bolig',
    interestScore: 100,
  },
  topicRow({ kind: 'ai_group', topic: 'Skjult gruppe', aiOk: false, rank: null }),
];

const priorRows: InteresseAggregatRow[] = [
  topicRow({
    runKey: '2026-12-27T22:10',
    runAt: priorRunAt,
    interestScore: 50,
    blueskyPosts: 40,
    newsItems: 1,
    topic: 'Politikk/partier/valg',
  }),
  topicRow({
    runKey: '2026-12-27T22:10',
    runAt: priorRunAt,
    rank: 2,
    topic: 'Bolig',
    interestScore: 35,
    blueskyPosts: 8,
    newsItems: 0,
  }),
];

const payload = aggregateInteresseSignaler([...latestRows, ...priorRows], {
  rowCount: latestRows.length + priorRows.length,
  limit: 250,
  hasNextCursor: false,
}, { formatOslo, nowMs: new Date(latestRunAt).getTime() + 60_000 });

assert.equal(payload.latestRun?.topics.length, 2);
assert.equal(payload.latestRun?.topics[0]?.topic, 'Politikk/partier/valg');
assert.equal(payload.latestRun?.topics[0]?.trend.interestScoreDelta, 10);
assert.equal(payload.latestRun?.groups.length, 1);
assert.equal(payload.latestRun?.groups[0]?.memberTopics.length, 2);
assert.equal(payload.stale, false);

const emptyPayload = aggregateInteresseSignaler(
  [
    topicRow({
      kind: 'run_empty',
      topic: '',
      blueskyPosts: 0,
      newsItems: 0,
      interestScore: 0,
      rank: null,
    }),
  ],
  { rowCount: 1, limit: 250, hasNextCursor: false },
  { formatOslo },
);
assert.equal(emptyPayload.latestRun?.empty, true);
assert.equal(emptyPayload.latestRun?.topics.length, 0);

const incompletePayload = aggregateInteresseSignaler(priorRows, {
  rowCount: 2,
  limit: 2,
  hasNextCursor: true,
}, { formatOslo });
assert.equal(incompletePayload.latestRun?.possiblyIncomplete, true);

assert.equal(isInteresseSnapshotStale(latestRunAt, new Date(latestRunAt).getTime() + 14 * 3_600_000), true);
assert.equal(isInteresseSnapshotStale(latestRunAt, new Date(latestRunAt).getTime() + 60_000), false);

console.log('lib/admin/oppfanget/interesse-signaler/aggregate.test.ts: ok');