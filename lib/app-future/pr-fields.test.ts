import assert from 'node:assert/strict';
import {
  parsePrAppFutureFields,
  prTitleImpliesSkipAppFuture,
  validatePrAppFutureFields,
} from '@/lib/app-future/pr-fields';

assert.equal(prTitleImpliesSkipAppFuture('[lokal-ai] docs'), true);
assert.equal(prTitleImpliesSkipAppFuture('  [lokal-ai] fix'), true);
assert.equal(prTitleImpliesSkipAppFuture('feat: nope'), false);

const assumed = parsePrAppFutureFields('[lokal-ai] test', '');
assert.equal(assumed.assumedFromTitle, true);
assert.equal(assumed.changelog.kind, 'skip');
assert.equal(assumed.roadmap.kind, 'none');

const validBody = `
Roadmap: valgomat -> pagar, apen-innsikt
Changelog: Vi har gjort det enklere å følge veikartet i appen.
`;

const parsed = parsePrAppFutureFields('feat: veikart', validBody);
assert.equal(parsed.roadmap.kind, 'slugs');
if (parsed.roadmap.kind === 'slugs') {
  assert.deepEqual(parsed.roadmap.items, [
    { slug: 'valgomat', status: 'in_progress' },
    { slug: 'apen-innsikt', status: 'done' },
  ]);
}
assert.equal(parsed.changelog.kind, 'text');
if (parsed.changelog.kind === 'text') {
  assert.ok(parsed.changelog.body.length >= 10);
}

assert.deepEqual(validatePrAppFutureFields('[lokal-ai] x', ''), []);

const missing = validatePrAppFutureFields('feat', 'ingen felter');
assert.equal(missing.length, 2);

const badSlug = validatePrAppFutureFields('feat', 'Roadmap: Bad_Slug\nChangelog: skip');
assert.ok(badSlug.some((i) => i.field === 'roadmap'));

const badLen = validatePrAppFutureFields('feat', 'Roadmap: ingen\nChangelog: kort');
assert.ok(badLen.some((i) => i.field === 'changelog'));

console.log('pr-fields.test.ts: ok');