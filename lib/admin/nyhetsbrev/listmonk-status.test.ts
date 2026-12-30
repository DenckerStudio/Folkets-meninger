import assert from 'node:assert/strict';
import {
  listmonkAllowsDirectStatusTransition,
  planListmonkStopStatusSteps,
} from '@/lib/admin/nyhetsbrev/listmonk-status';

assert.deepEqual(planListmonkStopStatusSteps('scheduled'), ['draft']);
assert.deepEqual(planListmonkStopStatusSteps('running'), ['cancelled']);
assert.deepEqual(planListmonkStopStatusSteps('draft'), []);

assert.equal(listmonkAllowsDirectStatusTransition('scheduled', 'cancelled'), false);
assert.equal(listmonkAllowsDirectStatusTransition('scheduled', 'draft'), true);
assert.equal(listmonkAllowsDirectStatusTransition('running', 'cancelled'), true);

/** Listmonk v6.2 mock: scheduled → cancelled returns HTTP 400. */
function simulateListmonkV62StatusPut(current: string, target: string): number {
  if (current === 'scheduled' && target === 'cancelled') {
    return 400;
  }
  if (target === 'draft' && current === 'scheduled') {
    return 200;
  }
  if (target === 'cancelled' && (current === 'running' || current === 'paused')) {
    return 200;
  }
  return 200;
}

assert.equal(simulateListmonkV62StatusPut('scheduled', 'cancelled'), 400);
const steps = planListmonkStopStatusSteps('scheduled');
assert.equal(simulateListmonkV62StatusPut('scheduled', steps[0]!), 200);

console.log('lib/admin/nyhetsbrev/listmonk-status.test.ts: ok');