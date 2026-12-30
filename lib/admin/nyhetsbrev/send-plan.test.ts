import assert from 'node:assert/strict';
import {
  isNyhetsbrevSendAtInFuture,
  nextFutureNyhetsbrevSendInstant,
  planNyhetsbrevSendAt,
  validateNyhetsbrevSendPlanBeforeListmonk,
} from '@/lib/admin/nyhetsbrev/send-plan';

const draftFriday = new Date('2026-12-26T07:00:00.000Z');
const settings = { sendHour: 15, sendMinute: 0 };

const beforeSlot = planNyhetsbrevSendAt(new Date('2026-12-26T12:00:00.000Z'), settings, draftFriday);
assert.equal(beforeSlot.requiresConfirm, false);
assert.equal(beforeSlot.approveMode, 'same_day');
assert.ok(isNyhetsbrevSendAtInFuture(beforeSlot.scheduledAtIso, new Date('2026-12-26T12:00:00.000Z')));

const afterSlot = planNyhetsbrevSendAt(new Date('2026-12-26T16:00:00.000Z'), settings, draftFriday);
assert.equal(afterSlot.requiresConfirm, true);
assert.equal(afterSlot.approveMode, 'next_friday');
assert.ok(isNyhetsbrevSendAtInFuture(afterSlot.scheduledAtIso, new Date('2026-12-26T16:00:00.000Z')));

const longAfter = planNyhetsbrevSendAt(new Date('2027-01-09T12:00:00.000Z'), settings, draftFriday);
assert.equal(longAfter.requiresConfirm, true);
assert.ok(isNyhetsbrevSendAtInFuture(longAfter.scheduledAtIso, new Date('2027-01-09T12:00:00.000Z')));
const longAfterInstant = new Date(longAfter.scheduledAtIso);
assert.ok(longAfterInstant.getTime() > new Date('2027-01-08T14:00:00.000Z').getTime());

const sendInstant = nextFutureNyhetsbrevSendInstant(
  new Date('2027-01-09T12:00:00.000Z'),
  settings,
  draftFriday,
);
assert.ok(sendInstant.getTime() > new Date('2027-01-09T12:00:00.000Z').getTime());

const gate = validateNyhetsbrevSendPlanBeforeListmonk(longAfter, true);
assert.equal(gate.ok, true);
const needsConfirm = validateNyhetsbrevSendPlanBeforeListmonk(longAfter, false);
assert.equal(needsConfirm.ok, false);
if (!needsConfirm.ok) {
  assert.equal(needsConfirm.requiresConfirm, true);
}

console.log('lib/admin/nyhetsbrev/send-plan.test.ts: ok');