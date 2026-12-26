import assert from 'node:assert/strict';
import { aggregateMatchedSearchEntityRows } from '@/lib/search/search-query-matched-aggregate';

const aggregated = aggregateMatchedSearchEntityRows(
  [
    { matched_kind: 'sak', matched_entity_hint: '123' },
    { matched_kind: 'sak', matched_entity_hint: '123' },
    { matched_kind: 'blogg', matched_entity_hint: 'x' },
    { matched_kind: null, matched_entity_hint: 'y' },
    { matched_kind: 'sak', matched_entity_hint: '456' },
  ],
  3,
);

assert.equal(aggregated.length, 0);

const withThree = aggregateMatchedSearchEntityRows(
  [
    { matched_kind: 'sak', matched_entity_hint: '123' },
    { matched_kind: 'sak', matched_entity_hint: '123' },
    { matched_kind: 'sak', matched_entity_hint: '123' },
    { matched_kind: 'politiker_media', matched_entity_hint: 'abc' },
    { matched_kind: 'politiker_media', matched_entity_hint: 'abc' },
  ],
  3,
);

assert.deepEqual(withThree, [
  { matchedKind: 'sak', matchedEntityHint: '123', count: 3 },
]);

console.log('lib/search/search-query-log.test.ts: ok');