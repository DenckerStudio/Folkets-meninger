import assert from 'node:assert/strict';
import test from 'node:test';
import type { SakVoteTotals } from '@/lib/stortinget';
import {
  computeUserMajorityAlignment,
  countUniqueEngagedIssues,
  pickPollIssuesForUserStances,
  stanceEngagedMajority,
  userStanceAlignsWithEngagedMajority,
} from '@/lib/profile/user-impact-model';

test('stanceEngagedMajority requires at least five engaged stances', () => {
  assert.equal(stanceEngagedMajority(3, 1), null);
  assert.equal(stanceEngagedMajority(3, 2), 'enig');
  assert.equal(stanceEngagedMajority(2, 3), 'uenig');
  assert.equal(stanceEngagedMajority(3, 3), 'tie');
});

test('userStanceAlignsWithEngagedMajority ignores ties', () => {
  assert.equal(userStanceAlignsWithEngagedMajority('enig', 'tie'), false);
  assert.equal(userStanceAlignsWithEngagedMajority('enig', 'enig'), true);
  assert.equal(userStanceAlignsWithEngagedMajority('uenig', 'enig'), false);
});

test('computeUserMajorityAlignment skips suppressed and tied majorities', () => {
  const totals: Record<string, SakVoteTotals> = {
    a: { for: 6, against: 2, abstain: 0, total: 8, suppressed: false },
    b: { for: 3, against: 3, abstain: 0, total: 6, suppressed: false },
    c: { for: 1, against: 1, abstain: 0, total: 0, suppressed: true },
    d: { for: 2, against: 1, abstain: 0, total: 3, suppressed: false },
  };
  const result = computeUserMajorityAlignment(
    [
      { issueId: 'a', stance: 'enig' },
      { issueId: 'b', stance: 'enig' },
      { issueId: 'c', stance: 'uenig' },
      { issueId: 'd', stance: 'enig' },
    ],
    totals,
  );
  assert.equal(result.comparableCount, 1);
  assert.equal(result.alignedCount, 1);
  assert.equal(result.percent, 100);
});

test('countUniqueEngagedIssues dedupes duplicate rows', () => {
  assert.equal(
    countUniqueEngagedIssues([
      { issueId: '1', stance: 'enig' },
      { issueId: '1', stance: 'uenig' },
      { issueId: '2', stance: 'uenig' },
    ]),
    2,
  );
});

test('pickPollIssuesForUserStances keeps only engaged issues with titles', () => {
  const picked = pickPollIssuesForUserStances(
    [
      { issueId: '10', stance: 'enig' },
      { issueId: '20', stance: 'uenig' },
    ],
    [
      { issueId: '10', title: 'B' },
      { issueId: '10', title: 'Duplicate' },
      { issueId: '30', title: 'Other' },
      { issueId: '20', title: '  ' },
    ],
  );
  assert.deepEqual(picked, [{ issueId: '10', title: 'B' }]);
});