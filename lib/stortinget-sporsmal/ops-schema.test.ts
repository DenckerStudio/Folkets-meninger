import assert from 'node:assert/strict';
import {
  parseStortingetSporsmalSyncBody,
  stortingetSporsmalSyncItemToRow,
} from '@/lib/stortinget-sporsmal/ops-schema';

const skriftlig = {
  id: 103001,
  legacy_id: 88001,
  sesjon_id: '2025-2026',
  sporsmal_type: 'skriftlig',
  status: 'besvart',
  title: 'Om helsetjenester',
  question_text: 'Hva vil regjeringen gjøre med kapasiteten i spesialisthelsetjenesten?',
  begrunnelse: 'Begrunnelse med flere linjer\nog avsnitt.',
  answer_text: 'Regjeringen vil følge opp med tiltak.',
  sporsmal_fra_id: 'VA',
  sporsmal_fra_navn: 'Ola Nordmann',
  sporsmal_fra_parti: 'A',
  besvart_dato: '2026-06-16T12:00:00+02:00',
  emner: [{ navn: 'Helse og omsorg', er_hovedemne: true }],
};

const muntlig = {
  id: 204002,
  sesjon_id: '2025-2026',
  sporsmal_type: 'sporretime',
  title: 'Spørsmål i spørretime',
  question_text: 'Hvorfor øker kostnadene?',
  answer_text: 'Svar fra statsministeren.',
  followups: [{ speaker_name: 'Representanten', text: 'Replikktekst' }],
  referat_id: 'refs-202526-06-16',
};

const skriftligParsed = parseStortingetSporsmalSyncBody({ items: [skriftlig] });
assert.equal(skriftligParsed.ok, true);

const muntligParsed = parseStortingetSporsmalSyncBody({ items: [muntlig] });
assert.equal(muntligParsed.ok, true);

const invalidType = parseStortingetSporsmalSyncBody({
  items: [{ ...skriftlig, sporsmal_type: 'ukjent' }],
});
assert.equal(invalidType.ok, false);

const empty = parseStortingetSporsmalSyncBody({ items: [] });
assert.equal(empty.ok, false);

if (!skriftligParsed.ok) {
  throw new Error('forventet gyldig skriftlig payload');
}
const row = stortingetSporsmalSyncItemToRow(
  skriftligParsed.input.items[0]!,
  '2026-12-21T10:00:00.000Z',
);
assert.equal(row.id, 103001);
assert.equal(row.synced_at, row.updated_at);
assert.deepEqual(row.followups, []);

console.log('lib/stortinget-sporsmal/ops-schema.test.ts ok');