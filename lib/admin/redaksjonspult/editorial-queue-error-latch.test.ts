import assert from 'node:assert/strict';
import {
  queueLoadShouldClearError,
  type EditorialQueueErrorLatch,
} from '@/lib/admin/redaksjonspult/editorial-queue-error-latch';

function latch(batchErrorActive: boolean): EditorialQueueErrorLatch {
  return { batchErrorActive };
}

assert.equal(queueLoadShouldClearError(undefined, latch(false)), true);
assert.equal(queueLoadShouldClearError({ preserveError: false }, latch(false)), true);
assert.equal(queueLoadShouldClearError({ preserveError: true }, latch(false)), false);
assert.equal(queueLoadShouldClearError(undefined, latch(true)), false);
assert.equal(queueLoadShouldClearError({ preserveError: false }, latch(true)), false);

console.log('lib/admin/redaksjonspult/editorial-queue-error-latch.test.ts: ok');