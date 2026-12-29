import assert from 'node:assert/strict';
import {
  formatDriftServiceAvailabilityLabel,
  formatN8nExecutionStatusLabel,
} from '@/lib/admin/drift/status-labels';

assert.equal(formatN8nExecutionStatusLabel('success'), 'Vellykket');
assert.equal(formatN8nExecutionStatusLabel('error'), 'Feilet');
assert.equal(formatN8nExecutionStatusLabel('running'), 'Kjører');
assert.equal(formatN8nExecutionStatusLabel('waiting'), 'Venter');
assert.equal(formatN8nExecutionStatusLabel('canceled'), 'Avbrutt');
assert.equal(formatN8nExecutionStatusLabel('crashed'), 'Krasjet');
assert.equal(formatN8nExecutionStatusLabel('new'), 'Ny');
assert.equal(formatN8nExecutionStatusLabel('weird'), 'weird');

assert.equal(
  formatDriftServiceAvailabilityLabel({ configured: false, available: false }),
  'Ikke konfigurert',
);
assert.equal(formatDriftServiceAvailabilityLabel({ configured: true, available: false }), 'Nede');
assert.equal(formatDriftServiceAvailabilityLabel({ configured: true, available: true }), 'Oppe');
assert.equal(
  formatDriftServiceAvailabilityLabel({ configured: true, available: true, latencyMs: 42 }),
  'Oppe · 42 ms',
);

console.log('lib/admin/drift/status-labels.test.ts: ok');