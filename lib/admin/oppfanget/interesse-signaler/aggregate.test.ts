import assert from 'node:assert/strict';
import {
  aggregateInteresseSignaler,
  dropOldestRunIfPaginatedBoundary,
  isInteresseSnapshotStale,
  pickTrendRunAt,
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
    fagmedierItems: null,
    etatItems: null,
    interesseorganisasjonItems: null,
    omrade: null,
    kildetype: null,
    interestScore: 60,
    aiGroup: 'Politikk/partier/valg',
    aiOk: true,
    rank: 1,
    windowHours: 48,
    signalNote: 'Interessesignal, ikke offentlig mening',
    sakerArticles: [],
    ...overrides,
  };
}

const latestRunAt = '2026-12-28T22:07:15.278Z';
const priorRunAt = '2026-12-27T22:10:00.000Z';
const tooOldRunAt = '2026-12-26T22:07:15.278Z';

const latestRows: InteresseAggregatRow[] = [
  topicRow({ rank: 1, interestScore: 60, topic: 'Politikk/partier/valg' }),
];

const priorRows: InteresseAggregatRow[] = [
  topicRow({
    runAt: priorRunAt,
    interestScore: 50,
    topic: 'Politikk/partier/valg',
  }),
];

const payload = aggregateInteresseSignaler([...latestRows, ...priorRows], {
  rowCount: 2,
  limit: 250,
  hasNextCursor: false,
}, { formatOslo, nowMs: new Date(latestRunAt).getTime() + 60_000 });

assert.equal(payload.latestRun?.topics[0]?.trend.interestScoreDelta, 10);
assert.equal(payload.trendRunAtIso, priorRunAt);

const fagSakPayload = aggregateInteresseSignaler(
  [
    topicRow({ topic: 'Bluesky-tema', rank: 1 }),
    topicRow({
      kind: 'fag_sak',
      topic: 'Selvkjørende biler i EU',
      windowHours: 720,
      newsItems: 14,
      newsSources: 5,
      interestScore: 72,
      rank: 1,
      aiGroup: 'TU, Digi | 2025-11-01–2025-12-01 | Teknologi/digitalisering',
      sakerArticles: [
        {
          tittel: 'Testartikkel',
          url: 'https://www.digi.no/test',
          kilde: 'Digi',
          dato: '2025-12-01',
          kildetype: 'fagmedium',
        },
      ],
    }),
  ],
  { rowCount: 2, limit: 250, hasNextCursor: false },
  { formatOslo },
);
assert.equal(fagSakPayload.latestRun?.topics.length, 1);
assert.equal(fagSakPayload.latestRun?.fagSaker.length, 1);
assert.equal(fagSakPayload.latestRun?.fagSaker[0]?.issueName, 'Selvkjørende biler i EU');
assert.equal(fagSakPayload.latestRun?.fagSaker[0]?.topicCategory, 'Teknologi/digitalisering');
assert.equal(fagSakPayload.latestRun?.fagSaker[0]?.articles.length, 1);

const noTrendPayload = aggregateInteresseSignaler(
  [
    ...latestRows,
    topicRow({ runAt: tooOldRunAt, interestScore: 40, topic: 'Politikk/partier/valg' }),
  ],
  { rowCount: 2, limit: 250, hasNextCursor: false },
  { formatOslo },
);
assert.equal(noTrendPayload.trendRunAtIso, null);
assert.equal(noTrendPayload.latestRun?.topics[0]?.trend.interestScoreDelta, null);

const latestMs = new Date(latestRunAt).getTime();
const run24h = pickTrendRunAt(
  [latestRunAt, priorRunAt, tooOldRunAt],
  latestRunAt,
  new Set(),
);
assert.equal(run24h, priorRunAt);

const run36hMs = latestMs - 36 * 3_600_000;
const run36h = new Date(run36hMs).toISOString();
assert.equal(pickTrendRunAt([latestRunAt, run36h], latestRunAt, new Set()), null);

const cut = dropOldestRunIfPaginatedBoundary(
  [
    topicRow({ runAt: latestRunAt }),
    topicRow({ runAt: priorRunAt, topic: 'Gammel' }),
  ],
  { rowCount: 2, limit: 2, hasNextCursor: true },
);
assert.equal(cut.rows.length, 1);
assert.equal(cut.rows[0]?.runAt, latestRunAt);
assert.ok(cut.excludedFromTrend.has(priorRunAt));

const trendAfterCut = aggregateInteresseSignaler(
  [
    topicRow({ runAt: latestRunAt, interestScore: 60, topic: 'A' }),
    topicRow({ runAt: priorRunAt, interestScore: 50, topic: 'A' }),
  ],
  { rowCount: 2, limit: 2, hasNextCursor: true },
  { formatOslo },
);
assert.equal(trendAfterCut.trendRunAtIso, null);
assert.equal(trendAfterCut.latestRun?.topics[0]?.trend.interestScoreDelta, null);

const emptyPayload = aggregateInteresseSignaler([], {
  rowCount: 0,
  limit: 250,
  hasNextCursor: false,
}, { formatOslo });
assert.equal(emptyPayload.emptyTable, true);
assert.equal(emptyPayload.stale, false);

assert.equal(isInteresseSnapshotStale(latestRunAt, new Date(latestRunAt).getTime() + 14 * 3_600_000), true);
assert.equal(isInteresseSnapshotStale(null), false);

console.log('lib/admin/oppfanget/interesse-signaler/aggregate.test.ts: ok');