import assert from 'node:assert/strict';
import test from 'node:test';
import {
  aggregateSporsmalSesjonCounts,
  countPolitikerSporsmalSesjon,
  getMinisterSporsmalMatchTitle,
  politicianRelatesToSporsmalRow,
  type PolitikerSporsmalCountRow,
} from '@/lib/politiker-sporsmal-count';

const rows: PolitikerSporsmalCountRow[] = [
  { id: '1', sporsmal_fra_id: 'REP1', sporsmal_til_navn: 'statsministeren' },
  { id: '2', sporsmal_fra_id: 'REP2', sporsmal_til_navn: 'statsministeren' },
  { id: '3', sporsmal_fra_id: 'JGS', sporsmal_til_navn: 'helse- og omsorgsministeren' },
  { id: '4', sporsmal_fra_id: 'REP3', sporsmal_til_navn: null },
];

test('getMinisterSporsmalMatchTitle normaliserer statsminister og -minister', () => {
  assert.equal(getMinisterSporsmalMatchTitle('Statsminister', true), 'statsministeren');
  assert.equal(getMinisterSporsmalMatchTitle('Helse- og omsorgsminister', true), 'helse- og omsorgsministeren');
  assert.equal(getMinisterSporsmalMatchTitle('Stortingsrepresentant', false), null);
});

test('politicianRelatesToSporsmalRow matcher fra-id og minister-tittel', () => {
  assert.equal(
    politicianRelatesToSporsmalRow(rows[0]!, 'REP1', null),
    true,
  );
  assert.equal(
    politicianRelatesToSporsmalRow(rows[0]!, 'JGS', 'statsministeren'),
    true,
  );
  assert.equal(
    politicianRelatesToSporsmalRow(rows[3]!, 'JGS', 'statsministeren'),
    false,
  );
});

test('countPolitikerSporsmalSesjon teller ikke besvart_av uten fra/til-match', () => {
  const smRows: PolitikerSporsmalCountRow[] = [
    { id: 'a', sporsmal_fra_id: 'OTHER', sporsmal_til_navn: 'statsministeren' },
    { id: 'b', sporsmal_fra_id: 'JGS', sporsmal_til_navn: null },
  ];
  assert.equal(countPolitikerSporsmalSesjon(smRows, 'JGS', 'statsministeren'), 2);
  assert.equal(countPolitikerSporsmalSesjon(smRows, 'OTHER', null), 1);
});

test('aggregateSporsmalSesjonCounts bygger kart for roster', () => {
  const map = aggregateSporsmalSesjonCounts(rows, [
    { id: 'JGS', tittel: 'Statsminister', erRegjeringsmedlem: true },
    { id: 'REP1', erRegjeringsmedlem: false },
  ]);
  assert.equal(map.get('JGS'), 3);
  assert.equal(map.get('REP1'), 1);
});