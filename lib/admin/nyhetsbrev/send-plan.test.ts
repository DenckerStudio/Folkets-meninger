import assert from 'node:assert/strict';
import { planNyhetsbrevSendAt } from '@/lib/admin/nyhetsbrev/send-plan';

const draftFriday = new Date('2026-12-26T07:00:00.000Z');
const settings = { sendHour: 15, sendMinute: 0 };

const beforeSlot = planNyhetsbrevSendAt(new Date('2026-12-26T12:00:00.000Z'), settings, draftFriday);
assert.equal(beforeSlot.requiresConfirm, false);
assert.equal(beforeSlot.approveMode, 'same_day');

const afterSlot = planNyhetsbrevSendAt(new Date('2026-12-26T16:00:00.000Z'), settings, draftFriday);
assert.equal(afterSlot.requiresConfirm, true);
assert.equal(afterSlot.approveMode, 'next_friday');

const saturdayAfter = planNyhetsbrevSendAt(new Date('2027-01-02T09:00:00.000Z'), settings, draftFriday);
assert.equal(saturdayAfter.requiresConfirm, true);
assert.ok(saturdayAfter.scheduledAtIso.includes('2027-01'));

console.log('lib/admin/nyhetsbrev/send-plan.test.ts: ok');