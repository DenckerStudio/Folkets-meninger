import assert from 'node:assert/strict';
import {
  milestoneFromGenerationFingerprint,
  parseSakMilestone,
  shouldAllowSakDraftForMilestone,
} from '@/lib/admin/publishing-studio/some-motor/sak-milestone';

assert.equal(parseSakMilestone('interest')?.kind, 'interest');
assert.equal(parseSakMilestone('vote:2026-12-20')?.date, '2026-12-20');

assert.equal(
  milestoneFromGenerationFingerprint('sak:103102:vote:2026-12-20:x'),
  'vote:2026-12-20',
);
assert.equal(milestoneFromGenerationFingerprint('traffic:103102:x'), 'interest');
assert.equal(
  milestoneFromGenerationFingerprint('stortinget:103102:recent_vote:bluesky'),
  'vote:legacy',
);

assert.equal(
  shouldAllowSakDraftForMilestone({
    newMilestone: 'interest',
    existingMilestones: ['interest'],
  }).allow,
  false,
);

assert.equal(
  shouldAllowSakDraftForMilestone({
    newMilestone: 'vote:2026-12-21',
    existingMilestones: ['soon:2026-12-15'],
  }).allow,
  true,
);

assert.equal(
  shouldAllowSakDraftForMilestone({
    newMilestone: 'vote:2026-12-21',
    existingMilestones: ['vote:legacy'],
  }).allow,
  false,
);

assert.equal(
  shouldAllowSakDraftForMilestone({
    newMilestone: 'soon:2026-12-30',
    existingMilestones: ['interest'],
  }).allow,
  true,
);

console.log('lib/admin/publishing-studio/some-motor/sak-milestone.test.ts: ok');