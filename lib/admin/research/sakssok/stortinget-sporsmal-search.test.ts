import assert from 'node:assert/strict';
import {
  extractDocument15NumberRefs,
  sporsmalSearchTerms,
} from '@/lib/admin/research/sakssok/stortinget-sporsmal-search';

assert.deepEqual(extractDocument15NumberRefs('Dokument nr. 15:116 (2026–2027)'), ['15:116']);

const terms = sporsmalSearchTerms('Tesla FSD godkjenning i Norge', 'Tesla selvkjøring');
assert.ok(terms.includes('tesla'));
assert.ok(terms.includes('fsd'));
assert.ok(terms.includes('godkjenning'));

console.log('stortinget-sporsmal-search.test.ts: ok');