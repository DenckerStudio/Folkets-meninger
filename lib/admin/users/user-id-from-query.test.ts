import assert from 'node:assert/strict';
import {
  isAdminUserIdQuery,
  parseAdminUsersUrlQuery,
} from '@/lib/admin/users/user-id-from-query';

const SAMPLE = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';

assert.equal(isAdminUserIdQuery(SAMPLE), true);
assert.equal(parseAdminUsersUrlQuery(SAMPLE).userId, SAMPLE);
assert.equal(parseAdminUsersUrlQuery(SAMPLE).textQuery, '');
assert.deepEqual(parseAdminUsersUrlQuery('ola@example.com'), {
  textQuery: 'ola@example.com',
  userId: null,
});

console.log('lib/admin/users/user-id-from-query.test.ts ok');