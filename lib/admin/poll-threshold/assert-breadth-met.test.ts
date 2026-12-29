import assert from 'node:assert/strict';
import { pollThresholdBreadthGateMessage } from '@/lib/admin/poll-threshold/assert-breadth-met';

assert.equal(
  pollThresholdBreadthGateMessage([
    { id: 'breadth', status: 'met', label: 'Bredde', detail: 'ok' },
  ]),
  null,
);
assert.match(
  pollThresholdBreadthGateMessage([
    { id: 'breadth', status: 'not_met', label: 'Bredde', detail: 'lite', value: 1 },
  ]) ?? '',
  /Breddekravet er ikke oppfylt/,
);

console.log('lib/admin/poll-threshold/assert-breadth-met.test.ts: ok');