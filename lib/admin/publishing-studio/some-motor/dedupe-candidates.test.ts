import assert from 'node:assert/strict';
import { dedupeSomeMotorCandidatesByIssue } from '@/lib/admin/publishing-studio/some-motor/dedupe-candidates';
import type { SomeMotorCandidate } from '@/lib/admin/publishing-studio/some-motor/types';

function candidate(
  partial: Partial<SomeMotorCandidate> & Pick<SomeMotorCandidate, 'autoSourceKind' | 'fingerprint'>,
): SomeMotorCandidate {
  return {
    relatedKind: 'sak',
    relatedId: '1',
    relatedTitle: 'T',
    canonicalUrl: 'https://example.com',
    sourceCorpus: 'c',
    suggestedBody: 'b',
    factReceipt: {},
    issueId: '103102',
    ...partial,
  };
}

const merged = dedupeSomeMotorCandidatesByIssue([
  candidate({ fingerprint: 'traffic:1', autoSourceKind: 'traffic' }),
  candidate({ fingerprint: 'stortinget:1:x', autoSourceKind: 'stortinget_activity' }),
]);
assert.equal(merged.length, 1);
assert.equal(merged[0]?.autoSourceKind, 'stortinget_activity');

console.log('lib/admin/publishing-studio/some-motor/dedupe-candidates.test.ts: ok');