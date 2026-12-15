import assert from 'node:assert/strict';
import {
  countInnleggSources,
  normalizeArgumentInnleggFields,
  resolveInnleggCount,
} from '@/lib/research/argument-maps/innlegg-count';

assert.equal(
  resolveInnleggCount({
    count: 5,
    sources: [{ title: 'a', url: '/x', source_type: 'innlegg' }],
  }),
  5,
);

assert.equal(
  resolveInnleggCount({
    count: 1,
    innlegg_count: 9,
    sources: [],
  }),
  9,
);

assert.equal(
  resolveInnleggCount({
    count: 0,
    sources: [
      { title: 'a', url: '/1', source_type: 'innlegg' },
      { title: 'b', url: '/2', source_type: 'merknad' },
      { title: 'c', url: '/3', source_type: 'innlegg' },
    ],
  }),
  2,
);

assert.equal(
  countInnleggSources([
    { title: 'a', url: 'https://example.com', source_type: 'ekstern' },
  ]),
  0,
);

const normalized = normalizeArgumentInnleggFields({
  argument: 'test',
  count: 2,
  innlegg_count: 7,
  delta: 0,
});
assert.equal(normalized.count, 7);
assert.equal(normalized.innlegg_count, 7);

console.log('lib/research/argument-maps/innlegg-count.test.ts ok');