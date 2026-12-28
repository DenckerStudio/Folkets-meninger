import assert from 'node:assert/strict';
import {
  scheduledInstantsEqual,
  validatePublishingScheduledAtPatch,
} from '@/lib/admin/publishing-studio/validate-publishing-schedule';

const now = Date.parse('2026-06-01T12:00:00.000Z');
const future = '2027-06-15T08:00:00.000Z';
const past = '2026-05-01T08:00:00.000Z';

assert.equal(
  validatePublishingScheduledAtPatch({
    existingScheduledAt: future,
    patchScheduledAt: future,
    nowMs: now,
  }).ok,
  true,
);

assert.equal(
  validatePublishingScheduledAtPatch({
    existingScheduledAt: null,
    patchScheduledAt: future,
    nowMs: now,
  }).ok,
  true,
);

const rejected = validatePublishingScheduledAtPatch({
  existingScheduledAt: null,
  patchScheduledAt: past,
  nowMs: now,
});
assert.equal(rejected.ok, false);

assert.equal(
  scheduledInstantsEqual('2027-06-15T08:00:00.000Z', '2027-06-15T08:00:00+00:00'),
  true,
);

assert.equal(
  validatePublishingScheduledAtPatch({
    existingScheduledAt: '2027-06-15T08:00:00.000Z',
    patchScheduledAt: '2027-06-15T08:00:00+00:00',
    nowMs: now,
  }).ok,
  true,
);

const createPast = validatePublishingScheduledAtPatch({
  existingScheduledAt: null,
  patchScheduledAt: past,
  nowMs: now,
});
assert.equal(createPast.ok, false);

console.log('lib/admin/publishing-studio/validate-publishing-schedule.test.ts: ok');