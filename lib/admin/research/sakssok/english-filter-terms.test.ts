import assert from 'node:assert/strict';
import {
  englishTermsFromSearchQuery,
  mergeEnglishTermsForDossierFilter,
} from '@/lib/admin/research/sakssok/english-filter-terms';

const terms = englishTermsFromSearchQuery('automated driving type approval');
assert.ok(terms.includes('automated'));
assert.ok(terms.includes('automated driving'));

const merged = mergeEnglishTermsForDossierFilter([], ['automated driving type approval']);
assert.ok(merged.includes('type approval'));

console.log('lib/admin/research/sakssok/english-filter-terms.test.ts: ok');