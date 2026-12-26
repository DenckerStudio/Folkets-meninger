import assert from 'node:assert/strict';
import {
  pickSearchLogEntityHint,
  sanitizeSearchQueryForLog,
} from '@/lib/search/search-query-sanitize';

assert.deepEqual(sanitizeSearchQueryForLog('  '), { query: '', shouldLog: false });
assert.deepEqual(sanitizeSearchQueryForLog('a'), { query: '', shouldLog: false });

const ok = sanitizeSearchQueryForLog('  Helsepolitikk  ');
assert.equal(ok.shouldLog, true);
assert.equal(ok.query, 'helsepolitikk');

const stripped = sanitizeSearchQueryForLog('kontakt test@example.com 99');
assert.equal(stripped.shouldLog, true);
assert.doesNotMatch(stripped.query, /@/);

const hint = pickSearchLogEntityHint([
  { kind: 'sak', id: 'sak:abc-123' },
  { kind: 'blogg', id: 'blogg:xyz' },
]);
assert.equal(hint.matchedKind, 'sak');
assert.equal(hint.matchedEntityHint, 'abc-123');

console.log('lib/search/search-query-sanitize.test.ts ok');