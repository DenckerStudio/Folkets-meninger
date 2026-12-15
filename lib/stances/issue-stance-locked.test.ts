import assert from 'node:assert/strict';
import {
  areStancesLockedByHearings,
  computeIssueStancesLocked,
  isHearingOpenForStances,
  isIssueClosedForStances,
} from './issue-stance-locked';

const future = new Date(Date.now() + 7 * 86_400_000).toISOString();
const past = new Date(Date.now() - 7 * 86_400_000).toISOString();

assert.equal(isIssueClosedForStances({ ferdigbehandlet: true }), true);
assert.equal(isIssueClosedForStances({ status: 'closed' }), true);
assert.equal(isIssueClosedForStances({ voting_closes_at: past }), true);
assert.equal(isIssueClosedForStances({ status: 'pending', ferdigbehandlet: false }), false);

assert.equal(
  isHearingOpenForStances({ horing_status: 'Aktiv', innspillsfrist: future }),
  true,
);
assert.equal(
  isHearingOpenForStances({ horing_status: 'Aktiv', innspillsfrist: past }),
  false,
);

assert.equal(areStancesLockedByHearings([]), false);
assert.equal(
  areStancesLockedByHearings([{ horing_status: 'Avholdt', innspillsfrist: past }]),
  true,
);
assert.equal(
  areStancesLockedByHearings([
    { horing_status: 'Avholdt', innspillsfrist: past },
    { horing_status: 'Aktiv', innspillsfrist: future },
  ]),
  false,
);

assert.equal(
  computeIssueStancesLocked({
    issue: { status: 'pending', ferdigbehandlet: false },
    relatedHearings: [{ horing_status: 'Avholdt', innspillsfrist: past }],
  }),
  true,
);

assert.equal(
  computeIssueStancesLocked({
    issue: { status: 'closed', ferdigbehandlet: true },
    relatedHearings: [{ horing_status: 'Aktiv', innspillsfrist: future }],
  }),
  true,
);

console.log('lib/stances/issue-stance-locked.test.ts: ok');