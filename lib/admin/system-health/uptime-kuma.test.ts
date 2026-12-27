import assert from 'node:assert/strict';
import {
  countMonitorsFromHeartbeatPayload,
  latestMonitorStatusFromHeartbeats,
} from '@/lib/admin/system-health/uptime-kuma';

assert.equal(latestMonitorStatusFromHeartbeats([{ status: 1 }, { status: 0 }]), 0);

const counted = countMonitorsFromHeartbeatPayload({
  heartbeatList: {
    '10': [{ status: 1 }],
    '11': [{ status: 3 }, { status: 1 }],
    '12': [{ status: 0 }],
  },
});
assert.equal(counted.total, 3);
assert.equal(counted.down, 1);

console.log('lib/admin/system-health/uptime-kuma.test.ts: ok');