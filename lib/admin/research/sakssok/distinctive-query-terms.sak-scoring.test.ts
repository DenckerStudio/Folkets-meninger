import assert from 'node:assert/strict';
import {
  filterSakScoringNeedles,
  isSakListingLowSignalTerm,
} from '@/lib/admin/research/sakssok/distinctive-query-terms';

assert.equal(isSakListingLowSignalTerm('forby'), true);
assert.equal(isSakListingLowSignalTerm('regulering'), true);
assert.equal(isSakListingLowSignalTerm('ulvejakt'), false);

const filtered = filterSakScoringNeedles(['ulvejakt', 'forby', 'rovvilt', 'regulering', 'tesla']);
assert.ok(filtered.includes('ulvejakt'));
assert.ok(filtered.includes('rovvilt'));
assert.ok(filtered.includes('tesla'));
assert.ok(!filtered.includes('forby'));
assert.ok(!filtered.includes('regulering'));

console.log('distinctive-query-terms.sak-scoring.test.ts: ok');