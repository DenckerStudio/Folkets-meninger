import assert from 'node:assert/strict';
import { isPgUniqueViolation } from '@/lib/pg-errors';

assert.equal(isPgUniqueViolation({ code: '23505' }), true);
assert.equal(isPgUniqueViolation({ cause: { code: '23505' } }), true);
assert.equal(isPgUniqueViolation({ code: '23503' }), false);

console.log('pg-errors.test.ts: ok');