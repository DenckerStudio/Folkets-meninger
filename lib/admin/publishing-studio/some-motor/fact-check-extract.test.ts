import assert from 'node:assert/strict';
import { runSomeMotorEditorialGuard } from '@/lib/admin/publishing-studio/some-motor/editorial-guard';
import {
  extractKnownPoliticianSurnamesFromPostText,
  extractNumericTokensFromPostText,
  extractPersonNamesFromPostText,
  normalizeNumberKey,
  numericTokenSupportedByCorpus,
  stripUrlsFromText,
  surnameSupportedByCorpus,
} from '@/lib/admin/publishing-studio/some-motor/fact-check-extract';

const reviewCorpus = 'Statsbudsjettet / Sak 12345 / 2026-12-20 / 45 %';

assert.deepEqual(extractPersonNamesFromPostText('Jonas Gahr Støre stemte for.'), ['Jonas Gahr Støre']);
assert.ok(extractKnownPoliticianSurnamesFromPostText('Statsminister Støre var i debatten.').includes('Støre'));

const maiSet = new Set(['mai']);
assert.deepEqual(extractKnownPoliticianSurnamesFromPostText('Mai er en god måned for demokrati.', maiSet), []);
assert.equal(
  runSomeMotorEditorialGuard({
    postText: 'Mai kan by på nye voteringer.',
    sourceCorpus: 'Stortingssak / høringsfrist i mai',
  }).ok,
  true,
);
assert.equal(surnameSupportedByCorpus('Støre', 'Debatt med Jonas Gahr Støre'), true);

assert.equal(normalizeNumberKey('4 200'), '4200');
assert.equal(normalizeNumberKey('1.234'), '1234');
assert.equal(normalizeNumberKey('45 %'), '45');

assert.equal(numericTokenSupportedByCorpus('1 234', 'Sak\n1234 sidevisninger'), true);
assert.equal(numericTokenSupportedByCorpus('1.234', 'visninger 1234'), true);
assert.equal(numericTokenSupportedByCorpus('99 %', 'andel 99%'), true);
assert.equal(numericTokenSupportedByCorpus('45 %', reviewCorpus), true);
assert.equal(numericTokenSupportedByCorpus('45', reviewCorpus), true);
assert.equal(numericTokenSupportedByCorpus('234', reviewCorpus), false);
assert.equal(numericTokenSupportedByCorpus('999', reviewCorpus), false);
assert.equal(numericTokenSupportedByCorpus('2026', 'Frist 2026-12-20 for høringen.'), true);
assert.equal(numericTokenSupportedByCorpus('2027', 'Innspill senest 12. januar 2027.'), true);

assert.deepEqual(extractNumericTokensFromPostText('Saken fikk 999 stemmer i Stortinget.'), ['999']);
assert.equal(
  runSomeMotorEditorialGuard({
    postText: 'Saken fikk 999 stemmer i Stortinget.',
    sourceCorpus: reviewCorpus,
  }).ok,
  false,
);
assert.equal(
  runSomeMotorEditorialGuard({
    postText: 'Hele 4200 personer har stemt.',
    sourceCorpus: reviewCorpus,
  }).ok,
  false,
);
assert.equal(
  runSomeMotorEditorialGuard({
    postText: 'Forslaget ble vedtatt med 88 mot 12.',
    sourceCorpus: reviewCorpus,
  }).ok,
  false,
);

const numbersInUrl = extractNumericTokensFromPostText(
  'Les mer https://example.com/votes/9999 og 42 %',
);
assert.ok(numbersInUrl.some((t) => t.includes('42')));
assert.equal(numbersInUrl.some((t) => t.includes('9999')), false);
assert.equal(stripUrlsFromText('a https://x.y/z b').includes('https'), false);

assert.equal(
  runSomeMotorEditorialGuard({
    postText: 'Statsbudsjettet — 45 % i henhold til dokumentene.',
    sourceCorpus: reviewCorpus,
  }).ok,
  true,
);

assert.equal(
  runSomeMotorEditorialGuard({
    postText: 'Sak 12345 behandles i komiteen.',
    sourceCorpus: reviewCorpus,
  }).ok,
  false,
);

assert.equal(
  runSomeMotorEditorialGuard({
    postText: 'Jonas Gahr Støre nevnte statsbudsjettet.',
    sourceCorpus: 'Statsminister Jonas Gahr Støre / Statsbudsjettet',
  }).ok,
  true,
);

console.log('lib/admin/publishing-studio/some-motor/fact-check-extract.test.ts: ok');