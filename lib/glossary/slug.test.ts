import assert from 'node:assert/strict';
import {
  glossarySlugFromTerm,
  isValidGlossarySlug,
  normalizeGlossarySlug,
} from '@/lib/glossary/slug';

assert.equal(normalizeGlossarySlug('  Kortvedtak  '), 'kortvedtak');
assert.equal(normalizeGlossarySlug('Spørretime'), 'sporretime');
assert.equal(normalizeGlossarySlug('Kongelig resolusjon'), 'kongelig-resolusjon');
assert.ok(isValidGlossarySlug('innstilling'));
assert.ok(!isValidGlossarySlug(''));
assert.ok(!isValidGlossarySlug('bad slug'));
assert.equal(glossarySlugFromTerm('Høringsinnspill'), 'horingsinnspill');

console.log('lib/glossary/slug.test.ts: ok');