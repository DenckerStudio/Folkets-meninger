import assert from 'node:assert/strict';
import {
  computeHeldUntilMs,
  publishingBlockedByShadowOrKill,
  shouldReleaseHeldItem,
} from '@/lib/admin/hurtigspor/state-machine';
import { canTransitionHurtigspor } from '@/lib/admin/hurtigspor/workflow-state';

assert.equal(canTransitionHurtigspor('detected', 'draft'), true);
assert.equal(canTransitionHurtigspor('held', 'published'), true);
assert.equal(canTransitionHurtigspor('published', 'held'), false);

assert.equal(
  shouldReleaseHeldItem({
    pipelineState: 'held',
    heldUntilIso: '2020-01-01T00:00:00.000Z',
    stopRequested: false,
    nowMs: Date.parse('2026-01-01T00:00:00.000Z'),
  }),
  'publish',
);

assert.equal(
  shouldReleaseHeldItem({
    pipelineState: 'held',
    heldUntilIso: '2099-01-01T00:00:00.000Z',
    stopRequested: true,
    nowMs: Date.now(),
  }),
  'stop',
);

assert.equal(publishingBlockedByShadowOrKill({ shadowMode: true, killSwitch: false }), true);
assert.equal(publishingBlockedByShadowOrKill({ shadowMode: false, killSwitch: true }), true);

const heldUntil = computeHeldUntilMs({
  nowMs: Date.parse('2026-06-01T12:00:00.000Z'),
  holdMinutes: 15,
  quietStart: '23:00',
  quietEnd: '06:30',
});
assert.ok(heldUntil > Date.parse('2026-06-01T12:00:00.000Z'));

console.log('lib/admin/hurtigspor/state-machine.test.ts: ok');