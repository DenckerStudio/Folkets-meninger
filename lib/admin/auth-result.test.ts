import assert from 'node:assert/strict';
import { resolveAdminApiAuth } from '@/lib/admin/auth-result';

const loggedOut = resolveAdminApiAuth(null, false);
assert.equal(loggedOut.ok, false);
if (!loggedOut.ok) {
  assert.equal(loggedOut.status, 401);
}

const loggedInNoRole = resolveAdminApiAuth({ id: 'user-1' }, false);
assert.equal(loggedInNoRole.ok, false);
if (!loggedInNoRole.ok) {
  assert.equal(loggedInNoRole.status, 403);
}

const adminOk = resolveAdminApiAuth({ id: 'admin-1' }, true);
assert.deepEqual(adminOk, { ok: true, userId: 'admin-1' });

console.log('lib/admin/auth-result.test.ts: ok (401 / 403 / admin)');