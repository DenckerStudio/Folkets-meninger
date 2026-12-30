import assert from 'node:assert/strict';
import { planNyhetsbrevSendAt } from '@/lib/admin/nyhetsbrev/send-plan';

const beforeSlot = planNyhetsbrevSendAt(new Date('2026-12-26T12:00:00.000Z'), {
  sendHour: 15,
  sendMinute: 0,
});
assert.equal(beforeSlot.requiresConfirm, false);
assert.equal(beforeSlot.approveMode, 'same_day');

const afterSlot = planNyhetsbrevSendAt(new Date('2026-12-26T16:00:00.000Z'), {
  sendHour: 15,
  sendMinute: 0,
});
assert.equal(afterSlot.requiresConfirm, true);
assert.equal(afterSlot.approveMode, 'next_friday');

console.log('lib/admin/nyhetsbrev/send-plan.test.ts: ok');