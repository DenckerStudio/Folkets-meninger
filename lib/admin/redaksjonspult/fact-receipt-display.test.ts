import assert from 'node:assert/strict';
import {
  extractUrlsFromPlainFactReceipt,
  factReceiptReadinessFromParsed,
  parseEditorialFactReceipt,
} from '@/lib/admin/redaksjonspult/fact-receipt-display';

const empty = parseEditorialFactReceipt(null);
assert.equal(empty.kind, 'empty');
assert.equal(factReceiptReadinessFromParsed(empty, 0), 'mangler');
assert.equal(factReceiptReadinessFromParsed(empty, 2), 'delvis');

const plain = parseEditorialFactReceipt('Sjekket mot SSB. Se https://www.ssb.no/test.');
assert.equal(plain.kind, 'plain');
if (plain.kind === 'plain') {
  assert.equal(plain.extractedUrls.length, 1);
  assert.match(plain.extractedUrls[0]!, /ssb\.no/);
}

const structured = parseEditorialFactReceipt(
  JSON.stringify({
    summary: 'Kort oppsummering',
    sources: [{ label: 'NRK', url: 'https://www.nrk.no/sak/1' }],
    verified_numbers: [{ label: 'Budsjett', value: '100 mill' }],
    motpart: { status: 'missing', note: 'Ingen motpart i dokumentene' },
    warnings: ['Mangler Stortingets dokument'],
  }),
);
assert.equal(structured.kind, 'structured');
if (structured.kind === 'structured') {
  assert.equal(structured.sources.length, 1);
  assert.equal(structured.verifiedNumbers.length, 1);
  assert.equal(structured.counterpart?.status, 'missing');
  assert.equal(structured.warnings.length, 1);
  assert.equal(factReceiptReadinessFromParsed(structured, 0), 'klar');
}

assert.deepEqual(extractUrlsFromPlainFactReceipt('Ingen lenke her'), []);

const camelCase = parseEditorialFactReceipt(
  JSON.stringify({
    verifiedNumbers: [{ label: 'Sidevisninger', value: '1200' }],
    verifiedDates: [{ label: 'Publisert', value: '2026-12-20' }],
    sources: [{ label: 'Kilde', url: 'https://www.folkets-meninger.no/blogg/test' }],
  }),
);
assert.equal(camelCase.kind, 'structured');
if (camelCase.kind === 'structured') {
  assert.equal(camelCase.verifiedNumbers[0]?.value, '1200');
  assert.equal(camelCase.verifiedDates[0]?.value, '2026-12-20');
}

console.log('lib/admin/redaksjonspult/fact-receipt-display.test.ts ok');