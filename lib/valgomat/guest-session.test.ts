import assert from 'node:assert/strict';
import {
  guestSessionToEngagedStances,
  parseValgomatGuestSession,
  upsertValgomatGuestAnswer,
  VALGOMAT_GUEST_SESSION_KEY,
  markValgomatGuestSessionComplete,
} from '@/lib/valgomat/guest-session';

const base = parseValgomatGuestSession(null);
assert.equal(Object.keys(base.answers).length, 0);

const withAnswer = upsertValgomatGuestAnswer(base, {
  stortinget_issue_id: '200329',
  stance: 'enig',
  title: 'Test sak',
  answered_at: '2026-01-01T00:00:00.000Z',
});
assert.equal(withAnswer.answers['200329']?.stance, 'enig');

const engaged = guestSessionToEngagedStances(withAnswer);
assert.equal(engaged.length, 1);
assert.equal(engaged[0]?.stortinget_issue_id, '200329');

const skip = upsertValgomatGuestAnswer(withAnswer, {
  stortinget_issue_id: '103102',
  stance: 'ikke_interessert',
  title: null,
});
assert.equal(guestSessionToEngagedStances(skip).length, 1);

const roundTrip = parseValgomatGuestSession(
  JSON.stringify(markValgomatGuestSessionComplete(withAnswer)),
);
assert.ok(roundTrip.completed_at);

assert.equal(VALGOMAT_GUEST_SESSION_KEY, 'fm_valgomat_guest_v1');

console.log('lib/valgomat/guest-session.test.ts ok');