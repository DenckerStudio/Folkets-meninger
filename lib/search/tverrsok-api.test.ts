import assert from 'node:assert/strict';
import {
  parseTverrsokKindFilter,
  tverrsokRateLimitKey,
} from '@/lib/search/tverrsok-api';

assert.equal(parseTverrsokKindFilter(null), 'all');
assert.equal(parseTverrsokKindFilter('blogg'), 'blogg');
assert.equal(parseTverrsokKindFilter('ukjent'), 'all');
assert.equal(tverrsokRateLimitKey('1.2.3.4'), 'tverrsok:ip:1.2.3.4');

console.log('lib/search/tverrsok-api.test.ts ok');