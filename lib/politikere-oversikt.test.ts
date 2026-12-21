import assert from 'node:assert/strict';
import test from 'node:test';
import {
  aktivPolitikerIds,
  enrichPolitikereWithActivity,
  filterPolitikereForOversikt,
  mergeActivePolitikere,
  type PolitikerRosterEntry,
} from '@/lib/politikere-oversikt-model';

const repA: PolitikerRosterEntry & { fornavn: string } = {
  id: 'A',
  fornavn: 'Aina',
  erRegjeringsmedlem: false,
};

const repB: PolitikerRosterEntry & { fornavn: string } = {
  id: 'B',
  fornavn: 'Bjørn',
  erRegjeringsmedlem: false,
};

const minister: PolitikerRosterEntry & { fornavn: string } = {
  id: 'A',
  fornavn: 'Aina',
  tittel: 'Finansminister',
  erRegjeringsmedlem: true,
  regjeringsSortering: 2,
};

test('mergeActivePolitikere dedupes regjering onto dagensrepresentant', () => {
  const merged = mergeActivePolitikere({
    dagensrepresentanter: [repA],
    regjering: [minister],
  });
  assert.equal(merged.length, 1);
  assert.equal(merged[0]?.id, 'A');
  assert.equal(merged[0]?.erRegjeringsmedlem, true);
  assert.equal(merged[0]?.tittel, 'Finansminister');
});

test('mergeActivePolitikere falls back to periode when dagensrepresentanter is empty', () => {
  const merged = mergeActivePolitikere({
    dagensrepresentanter: [],
    regjering: [],
    periodeFallback: [repB],
  });
  assert.deepEqual(merged.map((p) => p.id), ['B']);
});

test('enrichPolitikereWithActivity and filter hides inactive profiles without DB data', () => {
  const aktiv = aktivPolitikerIds([{ id: 'A' }], [{ id: 'M' }]);
  const counts = new Map([
    ['B', { votes_count: 0, sporsmal_count: 2, saker_count: 0 }],
  ]);

  const enriched = enrichPolitikereWithActivity(
    [
      { id: 'A', erRegjeringsmedlem: false },
      { id: 'B', erRegjeringsmedlem: false },
      { id: 'C', erRegjeringsmedlem: false },
    ],
    aktiv,
    counts,
  );

  assert.equal(enriched.find((p) => p.id === 'A')?.erAktiv, true);
  assert.equal(enriched.find((p) => p.id === 'B')?.sporsmal_count, 2);

  const visible = filterPolitikereForOversikt(enriched);
  assert.deepEqual(
    visible.map((p) => p.id).sort(),
    ['A', 'B'],
  );
});