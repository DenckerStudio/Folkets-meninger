import assert from 'node:assert/strict';
import { readResponseTotal } from '@/lib/admin/formbricks/response-meta';

assert.equal(readResponseTotal({ total: 42 }), 42);
assert.equal(readResponseTotal({ meta: { totalCount: 7 } }), 7);
assert.equal(readResponseTotal({ pagination: { total: 99 } }), 99);
assert.equal(readResponseTotal({ data: [{ id: 'a' }, { id: 'b' }] }), null);

console.log('lib/admin/formbricks/management-http.test.ts: ok');