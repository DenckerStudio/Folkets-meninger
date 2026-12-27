import assert from 'node:assert/strict';
import {
  blogChannelGenerationFingerprint,
  plannedSakChannelGenerationFingerprint,
  resolveBlogSafeChannelFingerprint,
} from '@/lib/admin/publishing-studio/some-motor/generation-fingerprint';
import { dedupeSomeMotorCandidatesByIssue } from '@/lib/admin/publishing-studio/some-motor/dedupe-candidates';
import type { SomeMotorCandidate } from '@/lib/admin/publishing-studio/some-motor/types';

function baseCandidate(
  partial: Partial<SomeMotorCandidate> & Pick<SomeMotorCandidate, 'autoSourceKind' | 'fingerprint'>,
): SomeMotorCandidate {
  return {
    relatedKind: 'blog',
    relatedId: 'slug',
    relatedTitle: 'T',
    canonicalUrl: 'https://example.com/blogg/slug',
    sourceCorpus: 'c',
    suggestedBody: 'b',
    factReceipt: {},
    issueId: null,
    ...partial,
  };
}

assert.equal(blogChannelGenerationFingerprint({ fingerprint: 'blog:min-slug' }, 'x'), 'blog:min-slug:x');

const blogWithRelatedSak = baseCandidate({
  autoSourceKind: 'blog',
  fingerprint: 'blog:min-slug',
  relatedKind: 'blog',
  issueId: null,
  sourceCorpus: 'Blogg + beriket sak-korpus',
});

const planned = resolveBlogSafeChannelFingerprint(blogWithRelatedSak, 'bluesky');
assert.equal(planned.usesSakDedup, false);
assert.equal(planned.generationFingerprint, 'blog:min-slug:bluesky');
assert.equal(planned.sakMilestone, null);

const blogIfMisconfigured = baseCandidate({
  autoSourceKind: 'blog',
  fingerprint: 'blog:min-slug',
  issueId: '200431',
});
const misconfigured = resolveBlogSafeChannelFingerprint(blogIfMisconfigured, 'x');
assert.equal(misconfigured.usesSakDedup, false);
assert.equal(misconfigured.generationFingerprint, 'blog:min-slug:x');
assert.notEqual(
  misconfigured.generationFingerprint,
  plannedSakChannelGenerationFingerprint({
    issueId: '200431',
    sakMilestone: 'interest',
    channel: 'x',
  }),
);

const activity = baseCandidate({
  autoSourceKind: 'stortinget_activity',
  fingerprint: 'sak:200431:soon:2027-01-07',
  relatedKind: 'sak',
  issueId: '200431',
  sakMilestone: 'soon:2027-01-07',
});

assert.equal(
  dedupeSomeMotorCandidatesByIssue([blogWithRelatedSak, activity]).length,
  2,
  'blogg og sak-aktivitet skal ikke slås sammen når blogg har issueId null',
);

const blogTiedToIssue = baseCandidate({
  autoSourceKind: 'blog',
  fingerprint: 'blog:min-slug',
  issueId: '200431',
});
assert.equal(
  dedupeSomeMotorCandidatesByIssue([blogTiedToIssue, activity]).length,
  1,
  'regresjon: blogg med issueId ville blitt fjernet til fordel for sak-kilde',
);

console.log('lib/admin/publishing-studio/some-motor/generation-fingerprint.test.ts: ok');