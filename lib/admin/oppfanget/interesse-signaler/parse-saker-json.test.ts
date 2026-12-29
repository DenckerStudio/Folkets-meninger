import assert from 'node:assert/strict';
import { parseInteresseSakerJson } from '@/lib/admin/oppfanget/interesse-signaler/parse-saker-json';

const valid = JSON.stringify([
  {
    tittel: 'EU-krav om overvåking',
    url: 'https://www.tu.no/eksempel',
    kilde: 'TU',
    dato: '2025-12-01',
    kildetype: 'fagmedium',
  },
  { tittel: 'Ugyldig', url: 'javascript:alert(1)' },
]);

const parsed = parseInteresseSakerJson(valid);
assert.equal(parsed.length, 1);
assert.equal(parsed[0]?.tittel, 'EU-krav om overvåking');

assert.deepEqual(parseInteresseSakerJson('not-json'), []);
assert.deepEqual(parseInteresseSakerJson(null), []);

console.log('lib/admin/oppfanget/interesse-signaler/parse-saker-json.test.ts: ok');