import assert from 'node:assert/strict';
import {
  releaseSomeMotorRunLock,
  seedSomeMotorRunLockForTests,
  someMotorRunLockStatus,
  tryAcquireSomeMotorRunLock,
} from '@/lib/admin/publishing-studio/some-motor/run-lock';

const prevTtl = process.env.PUBLISHING_SOME_MOTOR_RUN_LOCK_MAX_MS;
process.env.PUBLISHING_SOME_MOTOR_RUN_LOCK_MAX_MS = '60000';

releaseSomeMotorRunLock();

assert.equal(tryAcquireSomeMotorRunLock(), true);
assert.equal(someMotorRunLockStatus().running, true);
assert.equal(tryAcquireSomeMotorRunLock(), false);

releaseSomeMotorRunLock();
assert.equal(someMotorRunLockStatus().running, false);

const staleStart = new Date(Date.now() - 120_000).toISOString();
seedSomeMotorRunLockForTests(staleStart);
assert.equal(someMotorRunLockStatus().running, true);
assert.equal(tryAcquireSomeMotorRunLock(), true);
releaseSomeMotorRunLock();

if (prevTtl === undefined) delete process.env.PUBLISHING_SOME_MOTOR_RUN_LOCK_MAX_MS;
else process.env.PUBLISHING_SOME_MOTOR_RUN_LOCK_MAX_MS = prevTtl;

console.log('lib/admin/publishing-studio/some-motor/run-lock.test.ts: ok');