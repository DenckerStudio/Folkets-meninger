import assert from 'node:assert/strict';
import { fallbackInsightLabel } from '@/lib/admin/editorial-insight/resolve-page-title-fallback';

assert.equal(fallbackInsightLabel('/innspill'), null);
assert.equal(fallbackInsightLabel('/blogg/klima-plan'), 'klima plan');
assert.equal(fallbackInsightLabel('/dashboard/sak/42'), 'Stortingssak 42');

console.log('lib/admin/editorial-insight/resolve-page-titles.test.ts: ok');