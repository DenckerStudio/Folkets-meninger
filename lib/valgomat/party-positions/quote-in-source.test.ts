import assert from 'node:assert/strict';
import {
  normalizeValgomatQuoteText,
  valgomatQuoteFoundInSourceText,
} from '@/lib/valgomat/party-positions/quote-in-source';

assert.equal(normalizeValgomatQuoteText('  a   b  '), 'a b');
assert.equal(normalizeValgomatQuoteText('«hei»'), '"hei"');

const source = 'Partiet sier at miljø er viktig for fremtiden.';
assert.equal(
  valgomatQuoteFoundInSourceText('miljø er viktig', source),
  true,
);

assert.equal(
  valgomatQuoteFoundInSourceText('miljo er viktig', source),
  false,
);

const curly = 'De skriver: “grønn omstilling” i dokumentet.';
assert.equal(
  valgomatQuoteFoundInSourceText('"grønn omstilling"', curly),
  true,
);

const spaced = 'Linje   med    mange    ord.';
assert.equal(
  valgomatQuoteFoundInSourceText('med mange ord', spaced),
  true,
);

console.log('lib/valgomat/party-positions/quote-in-source.test.ts ok');