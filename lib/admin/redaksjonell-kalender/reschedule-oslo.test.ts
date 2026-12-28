import assert from 'node:assert/strict';
import { osloReschedulePreservingTime } from '@/lib/admin/redaksjonell-kalender/reschedule-oslo';
import { utcIsoToOsloLocalInput } from '@/lib/format/oslo-datetime';

const prev = '2026-06-15T06:00:00.000Z';
const moved = osloReschedulePreservingTime('2026-07-01', prev, 8);
assert.equal(moved.ok, true);
if (moved.ok) {
  const local = utcIsoToOsloLocalInput(moved.iso);
  assert.match(local, /^2026-07-01T/);
  const prevLocal = utcIsoToOsloLocalInput(prev);
  const prevTime = prevLocal.split('T')[1];
  const newTime = local.split('T')[1];
  assert.equal(newTime, prevTime);
}

console.log('lib/admin/redaksjonell-kalender/reschedule-oslo.test.ts: ok');