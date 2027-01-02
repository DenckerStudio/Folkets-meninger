import assert from 'node:assert/strict';
import {
  draftEvidenceSha256,
  POLL_DRAFT_EVIDENCE_VERSION,
  qualifyPollDraftEvidence,
  renderDraftEvidenceSummary,
  reviewPollDraftEvidence,
  type DraftEvidenceCandidate,
  type DraftEvidenceClaim,
  type DraftEvidenceReview,
  type DraftEvidenceSource,
} from './draft-evidence-contract';

const now = new Date('2027-01-01T12:00:00.000Z');
const sourceDates = {
  publishedAt: '2026-12-30T09:00:00.000Z',
  retrievedAt: '2026-12-31T11:00:00.000Z',
  verifiedAt: '2026-12-31T12:00:00.000Z',
  validUntil: '2027-01-03T12:00:00.000Z',
};
const issueId = '123456';
function source(
  id: string, kind: DraftEvidenceSource['kind'], sourceIdentity: string,
  status: DraftEvidenceSource['status'], url: string, publisher: string, canonicalText: string,
): DraftEvidenceSource {
  return {
    id, issueId, kind, sourceIdentity, title: 'Syntetisk dokument ' + id, publisher,
    status, url, canonicalText, sha256: draftEvidenceSha256(canonicalText),
    ...sourceDates, verification: 'verified', relation: 'exact_case_verified',
  };
}
const scope = source('case-1', 'official_case', issueId, 'case',
  'https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=123456', 'Syntetisk Storting',
  'Forslaget gjelder en syntetisk ordning, uten virkelige politiske påstander.');
const officialFor = source('doc-1', 'official_document', 'syntetisk-dokument-1', 'proposal',
  'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Syntetisk-for/', 'Syntetisk Storting',
  'I det syntetiske forslaget står ett oppdiktet argument for ordningen.');
const mediaAgainst = source('media-1', 'media_report', 'syntetisk-artikkel-1', 'reported',
  'https://example.org/syntetisk-mot', 'Syntetisk avis',
  'Den syntetiske avisen gjengir en oppdiktet innvending mot ordningen.');
const sources = [scope, officialFor, mediaAgainst];
const sourceMap = new Map(sources.map(s => [s.id, s]));
function evidence(s: DraftEvidenceSource) {
  return { sourceId: s.id, start: 0, end: s.canonicalText.length, quote: s.canonicalText, locator: 'Syntetisk avsnitt 1' };
}
const claims: DraftEvidenceClaim[] = [
  { id: 'claim-scope', kind: 'official_fact', role: 'scope', status: 'case',
    text: 'Det syntetiske forslaget gjelder en eksempelordning', evidence: [evidence(scope)] },
  { id: 'claim-for', kind: 'official_fact', role: 'for', status: 'proposal',
    text: 'Forslagsdokumentet gir et syntetisk argument for ordningen', evidence: [evidence(officialFor)] },
  { id: 'claim-against', kind: 'media_report', role: 'against', status: 'reported',
    text: 'Avisen gjengir en syntetisk innvending mot ordningen', evidence: [evidence(mediaAgainst)] },
];
const draft: DraftEvidenceCandidate = {
  schemaVersion: POLL_DRAFT_EVIDENCE_VERSION, track: 'stortinget', issueId,
  title: 'Bør den syntetiske eksempelordningen endres?',
  titleEvidence: [evidence(scope)], claims,
  neutralSummary: renderDraftEvidenceSummary(claims, sourceMap),
  sourceUrls: sources.map(s => ({ label: s.title, url: s.url })),
};
const qualified = qualifyPollDraftEvidence(draft, sources, now);
assert.ok(qualified.ok);
assert.match(qualified.digest, /^[a-f0-9]{64}$/);
assert.equal(qualified.validUntil, sourceDates.validUntil);
assert.match(draft.neutralSummary, /Argument mot – Medieomtale:/);
assert.match(draft.neutralSummary, /Syntetisk avis/);
assert.match(draft.neutralSummary, /Argument for – Forslag:/);
assert.equal(qualifyPollDraftEvidence(draft, [...sources].reverse(), now).ok, true);

const reviewer: DraftEvidenceReview = {
  reviewerUserId: '00000000-0000-4000-8000-000000000001',
  reviewedAt: '2026-12-31T13:00:00.000Z', expectedDigest: qualified.digest,
  checks: {
    exactCaseAndEverySourceVerified: true,
    everyClaimEntailedByQuotedEvidence: true,
    everyClaimRelevantToQuestion: true,
    datesStatusAndAttributionAccurate: true,
    neutralClearQuestion: true,
    sufficientBalancedCoverageWithoutInvention: true,
    canonicalSourceListComplete: true,
    plainLanguageAndNoDetachedCitations: true,
  },
};
assert.equal(reviewPollDraftEvidence(draft, sources, reviewer, now).ok, true);

function invalid(candidate: unknown, evidenceSources: unknown, code: string, clock = now) {
  assert.deepEqual(qualifyPollDraftEvidence(candidate, evidenceSources, clock), { ok: false, code });
}
function changeClaim(index: number, patch: Partial<DraftEvidenceClaim>): DraftEvidenceCandidate {
  const nextClaims = claims.map((claim, i) => i === index ? { ...claim, ...patch } : claim);
  return { ...draft, claims: nextClaims };
}
invalid({ ...draft, issueId: '999999' }, sources, 'CASE_MISMATCH');
invalid(draft, [{ ...scope, issueId: '999999' }, officialFor, mediaAgainst], 'CASE_MISMATCH');
invalid(draft, [{ ...scope, url: scope.url.replace('123456', '999999') }, officialFor, mediaAgainst], 'SOURCE_IDENTITY_INVALID');
invalid(draft, [{ ...scope, sourceIdentity: '999999' }, officialFor, mediaAgainst], 'SOURCE_IDENTITY_INVALID');
invalid(draft, [scope, { ...officialFor, url: 'https://example.org/document' }, mediaAgainst], 'SOURCE_IDENTITY_INVALID');
invalid(draft, [scope, { ...officialFor, sha256: 'f'.repeat(64) }, mediaAgainst], 'SOURCE_HASH_INVALID');
invalid(draft, [scope, { ...officialFor, canonicalText: officialFor.canonicalText + ' Endret.' }, mediaAgainst], 'SOURCE_HASH_INVALID');
invalid(draft, [scope, { ...officialFor, validUntil: '2027-01-01T12:00:00.000Z' }, mediaAgainst], 'SOURCE_UNVERIFIED_OR_EXPIRED');
invalid(draft, [scope, { ...officialFor, verification: 'unverified' }, mediaAgainst], 'INVALID_SCHEMA');
invalid(draft, [scope, { ...officialFor, retrievedAt: '2027-01-02T12:00:00.000Z' }, mediaAgainst], 'SOURCE_UNVERIFIED_OR_EXPIRED');
invalid(draft, sources, 'SOURCE_UNVERIFIED_OR_EXPIRED', new Date('2027-01-03T12:00:00.000Z'));
invalid(draft, sources.map(s => ({ ...s, validUntil: '2027-02-01T12:00:00.000Z' })), 'SOURCE_UNVERIFIED_OR_EXPIRED', new Date('2027-01-10T12:00:00.000Z'));
invalid(changeClaim(1, { evidence: [{ ...evidence(officialFor), quote: 'Uvedkommende syntetisk sitat' }] }), sources, 'EVIDENCE_INVALID');
invalid(changeClaim(1, { evidence: [{ ...evidence(officialFor), end: officialFor.canonicalText.length + 1 }] }), sources, 'EVIDENCE_INVALID');
invalid(changeClaim(1, { evidence: [{ ...evidence(officialFor), sourceId: 'missing' }] }), sources, 'EVIDENCE_INVALID');
invalid(changeClaim(1, { status: 'adopted' }), sources, 'SOURCE_STATUS_OR_KIND_MISMATCH');
invalid(changeClaim(2, { kind: 'official_fact' }), sources, 'SOURCE_STATUS_OR_KIND_MISMATCH');
invalid(changeClaim(2, { role: 'scope' }), sources, 'INSUFFICIENT_SCOPE_OR_COVERAGE');
invalid(changeClaim(2, { role: 'context' }), sources, 'INSUFFICIENT_SCOPE_OR_COVERAGE');
invalid(changeClaim(1, { id: claims[0].id }), sources, 'DUPLICATE_CLAIM');
invalid(changeClaim(1, { text: claims[0].text }), sources, 'DUPLICATE_CLAIM');
invalid(draft, [scope, { ...officialFor, title: 'Syntetisk dokument [18]' }, mediaAgainst], 'INVALID_SCHEMA');
invalid(changeClaim(1, { text: claims[1].text + ' [18]' }), sources, 'INVALID_SCHEMA');
invalid(changeClaim(1, { text: claims[1].text + ' https://example.org' }), sources, 'INVALID_SCHEMA');
invalid({ ...draft, title: draft.title + '[2]' }, sources, 'INVALID_SCHEMA');
invalid({ ...draft, titleEvidence: [evidence(mediaAgainst)] }, sources, 'EVIDENCE_INVALID');
invalid({ ...draft, neutralSummary: draft.neutralSummary + ' Ubegrunnet tillegg [5].' }, sources, 'CANONICAL_SUMMARY_MISMATCH');
invalid({ ...draft, sourceUrls: draft.sourceUrls.slice(0, 1) }, sources, 'CANONICAL_SOURCE_LIST_MISMATCH');
invalid({ ...draft, sourceUrls: [...draft.sourceUrls, { label: 'Uvedkommende', url: 'https://example.org/extra' }] }, sources, 'CANONICAL_SOURCE_LIST_MISMATCH');
invalid(draft, [...sources, source('extra-1', 'media_report', 'extra-id', 'reported', 'https://example.org/extra', 'Syntetisk avis', 'Uvedkommende syntetisk tekst.')], 'UNUSED_SOURCE');
invalid(draft, [...sources, scope], 'DUPLICATE_SOURCE');
assert.deepEqual(reviewPollDraftEvidence(draft, sources, { ...reviewer, expectedDigest: 'f'.repeat(64) }, now), { ok: false, code: 'REVIEW_DIGEST_MISMATCH' });
assert.deepEqual(reviewPollDraftEvidence(draft, sources, { ...reviewer, reviewedAt: '2026-12-30T12:00:00.000Z' }, now), { ok: false, code: 'REVIEW_INVALID' });
assert.deepEqual(reviewPollDraftEvidence(draft, sources, { ...reviewer, checks: { ...reviewer.checks, everyClaimRelevantToQuestion: false } }, now), { ok: false, code: 'REVIEW_INVALID' });
const revisedClaims = claims.map((claim, i) => i === 1 ? { ...claim, text: 'Forslagsdokumentets syntetiske argument er omformulert' } : claim);
const revised = { ...draft, claims: revisedClaims, neutralSummary: renderDraftEvidenceSummary(revisedClaims, sourceMap) };
const revisedResult = qualifyPollDraftEvidence(revised, sources, now);
assert.ok(revisedResult.ok);
assert.notEqual(revisedResult.digest, qualified.digest);
assert.deepEqual(reviewPollDraftEvidence(revised, sources, reviewer, now), { ok: false, code: 'REVIEW_DIGEST_MISMATCH' });

console.log('draft-evidence-contract.test.ts: ok');

// Official case metadata has no documented publication date. The actual
// retrieval date is explicitly labelled, not silently presented as publication.
const undatedScope = { ...scope, publishedAt: null };
const undatedSources = [undatedScope, officialFor, mediaAgainst];
const undatedDraft = {
  ...draft,
  neutralSummary: renderDraftEvidenceSummary(claims, new Map(undatedSources.map(s => [s.id, s]))),
};
assert.match(undatedDraft.neutralSummary, /hentet 2026-12-31 \(publiseringsdato ikke oppgitt\)/u);
assert.equal(qualifyPollDraftEvidence(undatedDraft, undatedSources, now).ok, true);
invalid(draft, [scope, { ...officialFor, publishedAt: null }, mediaAgainst], 'SOURCE_UNVERIFIED_OR_EXPIRED');
invalid(draft, [scope, officialFor, { ...mediaAgainst, publishedAt: null }], 'SOURCE_UNVERIFIED_OR_EXPIRED');
invalid(changeClaim(1, { status: 'case', evidence: [evidence(scope)] }), sources, 'INSUFFICIENT_SCOPE_OR_COVERAGE');
