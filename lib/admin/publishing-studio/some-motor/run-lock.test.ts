import assert from 'node:assert/strict';
import {
  releaseSomeMotorRunLock,
  someMotorRunLockStatus,
  tryAcquireSomeMotorRunLock,
} from '@/lib/admin/publishing-studio/some-motor/run-lock';

releaseSomeMotorRunLock();

assert.equal(tryAcquireSomeMotorRunLock(), true);
assert.equal(someMotorRunLockStatus().running, true);
assert.equal(tryAcquireSomeMotorRunLock(), false);

releaseSomeMotorRunLock();
assert.equal(someMotorRunLockStatus().running, false);

console.log('lib/admin/publishing-studio/some-motor/run-lock.test.ts: ok');