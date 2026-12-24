import assert from 'node:assert/strict';
import {
  formatComparableVoteringerIntroNb,
  formatSakCountNb,
  formatVoteringCountNb,
  partyBlocLabelNb,
} from '@/lib/partikartet/copy';

assert.equal(partyBlocLabelNb('hoyre'), 'Høyre');
assert.equal(partyBlocLabelNb('venstre'), 'Venstre');
assert.equal(partyBlocLabelNb('senter'), 'Senter');

assert.equal(formatSakCountNb(1), '1 sak');
assert.equal(formatSakCountNb(3), '3 saker');
assert.equal(formatVoteringCountNb(1), '1 votering');
assert.equal(formatVoteringCountNb(5), '5 voteringer');

assert.equal(
  formatComparableVoteringerIntroNb(1, 1),
  'Basert på 1 sammenlignbar votering fra 1 sak.',
);
assert.equal(
  formatComparableVoteringerIntroNb(12, 48),
  'Basert på 12 sammenlignbare voteringer fra 48 saker.',
);

console.log('lib/partikartet/copy.test.ts ok');