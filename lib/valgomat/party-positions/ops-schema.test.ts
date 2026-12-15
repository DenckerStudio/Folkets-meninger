import assert from 'node:assert/strict';
import {
  parseValgomatPartyPositionsBatchBody,
  standpunktToDbColumns,
} from '@/lib/valgomat/party-positions/ops-schema';

const pastandId = '11111111-1111-4111-8111-111111111111';

function validRow(overrides: Record<string, unknown> = {}) {
  return {
    parti_id: 'A',
    pastand_id: pastandId,
    standpunkt: 1,
    kildetype: 'votering',
    kilde_url: 'https://example.com/kilde',
    sitat: 'ordrett sitat',
    kildetekst: 'Intro. ordrett sitat. Slutt.',
    dato: '2026-06-01',
    konfidens: 0.85,
    ...overrides,
  };
}

const ok = parseValgomatPartyPositionsBatchBody({ items: [validRow()] });
assert.equal(ok.ok, true);

const ukjent = parseValgomatPartyPositionsBatchBody({
  items: [validRow({ standpunkt: 'ukjent' })],
});
assert.equal(ukjent.ok, true);
if (ukjent.ok) {
  const cols = standpunktToDbColumns(ukjent.input.items[0]!.standpunkt);
  assert.equal(cols.standpunkt_unknown, true);
  assert.equal(cols.standpunkt_score, null);
}

const scale = parseValgomatPartyPositionsBatchBody({
  items: [validRow({ standpunkt: -2 }), validRow({ standpunkt: 2 })],
});
assert.equal(scale.ok, true);

const badScale = parseValgomatPartyPositionsBatchBody({
  items: [validRow({ standpunkt: 3 })],
});
assert.equal(badScale.ok, false);

const media = parseValgomatPartyPositionsBatchBody({
  items: [validRow({ kildetype: 'media' })],
});
assert.equal(media.ok, true, 'media valideres per rad, ikke i zod');

const unknownParti = parseValgomatPartyPositionsBatchBody({
  items: [validRow({ parti_id: 'XYZ' })],
});
assert.equal(unknownParti.ok, false);

console.log('lib/valgomat/party-positions/ops-schema.test.ts ok');