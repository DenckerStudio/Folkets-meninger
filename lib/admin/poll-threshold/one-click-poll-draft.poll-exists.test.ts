import assert from 'node:assert/strict';
import {
  POLL_THRESHOLD_POLL_EXISTS_MESSAGE,
  pollThresholdPollExistsConflict,
} from '@/lib/admin/poll-threshold/one-click-poll-conflicts';

const result = pollThresholdPollExistsConflict();
assert.equal(result.ok, false);
assert.equal(result.status, 409);
assert.equal(result.error, POLL_THRESHOLD_POLL_EXISTS_MESSAGE);
assert.equal(
  result.error,
  'Saken har allerede en avstemning, så det ble ikke laget et nytt utkast.',
);

console.log('lib/admin/poll-threshold/one-click-poll-draft.poll-exists.test.ts: ok');