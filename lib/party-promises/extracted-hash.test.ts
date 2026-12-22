import assert from 'node:assert/strict';
import { computePartyPromiseExtractedHash } from '@/lib/party-promises/extracted-hash';

const base = {
  party_code: 'A',
  period: '2025-2029',
  source_url: 'https://example.com/program.pdf',
  promise_text: 'Satser på fornybar energi.',
  chapter: 'Klima',
  page_number: 12,
};

const h1 = computePartyPromiseExtractedHash(base);
const h2 = computePartyPromiseExtractedHash({
  ...base,
  party_code: ' A ',
  promise_text: ' Satser på fornybar energi. ',
});
assert.equal(h1, h2);
assert.match(h1, /^[a-f0-9]{64}$/);

const h3 = computePartyPromiseExtractedHash({
  ...base,
  promise_text: 'Annen formulering.',
});
assert.notEqual(h1, h3);

console.log('lib/party-promises/extracted-hash.test.ts ok');