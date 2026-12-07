import assert from 'node:assert/strict';
import {
  deriveChangelogTitle,
  isInternalOnlyPrFile,
  parsePrAppFutureFields,
  shouldSkipChangelog,
  stripConventionalPrTitlePrefix,
  validatePrAppFutureFields,
} from '@/lib/app-future/pr-fields';

assert.equal(shouldSkipChangelog({ changelogField: 'skip' }), true);
assert.equal(shouldSkipChangelog({ title: 'lokal-ai: runner' }), true);
assert.equal(shouldSkipChangelog({ title: '[lokal-ai] test' }), true);
assert.equal(shouldSkipChangelog({ title: 'docs: typos' }), true);
assert.equal(shouldSkipChangelog({ branch: 'lokal-ai/foo' }), true);
assert.equal(
  shouldSkipChangelog({ files: ['docs/foo.md', 'supabase/migrations/x.sql'] }),
  true,
);
assert.equal(shouldSkipChangelog({ files: ['docs/foo.md', 'components/x.tsx'] }), false);

assert.equal(isInternalOnlyPrFile('lib/foo.test.ts'), true);
assert.equal(isInternalOnlyPrFile('app/page.tsx'), false);

assert.equal(stripConventionalPrTitlePrefix('feat(ui): bedre veikart'), 'bedre veikart');

const derived = deriveChangelogTitle({
  changelogBody: 'Du ser endringen med én gang. Mer tekst her.',
  prTitle: 'fix: noe',
});
assert.equal(derived, 'Du ser endringen med én gang.');

const explicit = parsePrAppFutureFields('feat: x', `Roadmap: ingen
Changelog-tittel: Egen tittel her
Changelog: Brukere får en tydeligere forklaring på hva som er nytt i denne versjonen.`);

assert.equal(explicit.changelog.kind, 'text');
if (explicit.changelog.kind === 'text') {
  assert.equal(explicit.changelog.title, 'Egen tittel her');
}

assert.equal(shouldSkipChangelog({ title: 'feat', changelogField: 'skip' }), true);
assert.deepEqual(validatePrAppFutureFields('feat', 'Roadmap: ingen\nChangelog: skip'), []);

const missing = validatePrAppFutureFields('feat', 'ingen felter');
assert.equal(missing.length, 2);

console.log('pr-fields.test.ts: ok');