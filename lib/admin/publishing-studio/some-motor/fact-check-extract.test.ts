import assert from 'node:assert/strict';
import {
  extractNumericTokensFromPostText,
  extractPersonNamesFromPostText,
  numericTokenSupportedByCorpus,
  stripUrlsFromText,
} from '@/lib/admin/publishing-studio/some-motor/fact-check-extract';

assert.deepEqual(extractPersonNamesFromPostText('Jonas Gahr Støre stemte for.'), ['Jonas Gahr Støre']);

assert.equal(
  numericTokenSupportedByCorpus('1 234', 'Sak\n1234 sidevisninger'),
  true,
);
assert.equal(
  numericTokenSupportedByCorpus('1.234', 'visninger 1234'),
  true,
);
assert.equal(
  numericTokenSupportedByCorpus('99 %', 'andel 99%'),
  true,
);

const numbersInUrl = extractNumericTokensFromPostText(
  'Les mer https://example.com/votes/9999 og 42 %',
);
assert.ok(numbersInUrl.some((t) => t.includes('42')));
assert.equal(numbersInUrl.some((t) => t.includes('9999')), false);
assert.equal(stripUrlsFromText('a https://x.y/z b').includes('https'), false);

console.log('lib/admin/publishing-studio/some-motor/fact-check-extract.test.ts: ok');