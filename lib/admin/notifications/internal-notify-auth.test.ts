import assert from 'node:assert/strict';
import {
  FM_ADMIN_NOTIFY_HEADER,
  safeEqualAdminNotifySecret,
  verifyInternalAdminNotifyAuth,
} from '@/lib/admin/notifications/internal-notify-auth';

const original = process.env.ADMIN_NOTIFY_API_KEY;

function resetEnv(): void {
  if (original === undefined) delete process.env.ADMIN_NOTIFY_API_KEY;
  else process.env.ADMIN_NOTIFY_API_KEY = original;
}

process.env.ADMIN_NOTIFY_API_KEY = 'notify-test-key';

assert.deepEqual(verifyInternalAdminNotifyAuth(new Request('http://localhost')).ok, false);
const missing = verifyInternalAdminNotifyAuth(new Request('http://localhost'));
assert.equal(missing.ok, false);
if (!missing.ok) assert.equal(missing.status, 401);

const bad = verifyInternalAdminNotifyAuth(
  new Request('http://localhost', { headers: { [FM_ADMIN_NOTIFY_HEADER]: 'wrong' } }),
);
assert.equal(bad.ok, false);
if (!bad.ok) assert.equal(bad.status, 401);

assert.equal(safeEqualAdminNotifySecret('short', 'much-longer-wrong-key'), false);
assert.equal(safeEqualAdminNotifySecret('notify-test-key', 'notify-test-key'), true);

const good = verifyInternalAdminNotifyAuth(
  new Request('http://localhost', { headers: { [FM_ADMIN_NOTIFY_HEADER]: 'notify-test-key' } }),
);
assert.equal(good.ok, true);

delete process.env.ADMIN_NOTIFY_API_KEY;
const unset = verifyInternalAdminNotifyAuth(
  new Request('http://localhost', { headers: { [FM_ADMIN_NOTIFY_HEADER]: 'notify-test-key' } }),
);
assert.equal(unset.ok, false);
if (!unset.ok) assert.equal(unset.status, 503);

resetEnv();

console.log('lib/admin/notifications/internal-notify-auth.test.ts: ok');