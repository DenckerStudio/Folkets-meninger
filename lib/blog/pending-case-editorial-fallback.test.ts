import assert from 'node:assert/strict';
import { selectPendingEditorialFallback as select, verifyPendingEditorialFallback as verify, verifyPendingEditorialSummary as verifySummary } from './pending-case-editorial-fallback';

const now = Date.parse('2027-01-01T18:45:00.000Z');
const iso = new Date(now).toISOString();
const zero = { recentPublished: 0, olderPublished: 0, pending: 0, expired: 0, rejected: 0, unknown: 0 };
const id = '200614';
const caseUrl = (id: string) => 'https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=' + id;
const row = {
  id, kind: 'case', sourceState: 'pending', sourceDate: '2026-12-29T12:00:00.000Z', sourceDateKind: 'last_updated',
  officialUrl: caseUrl(id), nextAction: 'investigate_source', linkedCoverage: zero,
};
const gate = { force_event_key: '', oslo_date: '2027-01-01', readAt: iso, drafted_today: 0, attempts_today: 0, blocked_keys: [], recent_sak_ids: [] };
const caps = { maxDraftsPerDay: 1, maxAttemptsPerDay: 2 };
const buildResult = { no_candidates: true, reason: 'none_eligible' };
const opportunities = { ok: true, mode: 'editorial_discovery_only', autoGenerate: false, availability: { cases: true, hearings: true, coverage: true }, candidates: [row] };
const input = { buildResult, gate, caps, opportunities };
const selected = select(input, now);
assert.equal(selected.status, 'verify_evidence');
assert.equal(selected.autoGenerate, false);
assert.equal(selected.reviewOnly, true);

for (const bad of [
  { ...input, buildResult: { no_candidates: true, reason: 'fetch_failed' } },
  { ...input, buildResult: { no_candidates: false, reason: 'none_eligible' } },
  { ...input, gate: { ...gate, force_event_key: 'sak-forklart:' + id } },
  { ...input, gate: { ...gate, drafted_today: 1, attempts_today: 1 } },
  { ...input, gate: { ...gate, attempts_today: 2 } },
  { ...input, gate: { ...gate, blocked_keys: ['sak-forklart:' + id] } },
  { ...input, gate: { ...gate, blocked_keys: ['sak:' + id] } },
  { ...input, gate: { ...gate, recent_sak_ids: [id] } },
  { ...input, gate: { ...gate, readAt: '2027-01-01T18:43:00Z' } },
  { ...input, gate: { ...gate, oslo_date: '2026-12-31' } },
  { ...input, gate: { ...gate, blocked_keys: null } },
  { ...input, caps: { ...caps, maxAttemptsPerDay: 0 } },
  { ...input, opportunities: { ...opportunities, ok: false } },
  { ...input, opportunities: { ...opportunities, autoGenerate: true } },
  { ...input, opportunities: { ...opportunities, availability: { cases: true, hearings: false, coverage: true } } },
  { ...input, opportunities: { ...opportunities, candidates: [row,row] } },
  ...[
    { ...row, sourceState: 'closed' },
    { ...row, kind: 'hearing' },
    { ...row, sourceDate: '2026-11-01T00:00:00Z' },
    { ...row, sourceDate: '2027-01-02T00:00:00Z' },
    { ...row, nextAction: 'recover_existing' },
    { ...row, officialUrl: caseUrl('200610') },
    { ...row, linkedCoverage: null },
    ...Object.keys(zero).map(key => ({ ...row, linkedCoverage: { ...zero, [key]: 1 } })),
  ].map(r => ({ ...input, opportunities: { ...opportunities, candidates: [r] } })),
]) assert.equal(select(bad, now).status, 'hold', JSON.stringify(bad));

const evidence = {
  ok: true, mode: 'editorial_discovery_only', autoGenerate: false,
  nextAction: 'editorial_fact_check', candidateEventKey: 'sak-forklart:' + id,
  thematicCoverage: 'requires_editorial_review', lifecycle: zero,
  case: { id, title: 'Test: representantforslag', sourceState: 'pending', officialUrl: caseUrl(id),
    verifiedAt: iso, registeredUpdateDate: row.sourceDate, reference: 'Dokument 8:90 S (2026-2027)' },
  primarySource: { documentKind: 'representantforslag', reference: 'Dokument 8:90 S (2026-2027)',
    url: 'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Representantforslag/2026-2027/dok8-202627-090s/',
    fetchedUrl: 'https://data.stortinget.no/eksport/publikasjon?publikasjonid=dok8-202627-090s&format=html',
    excerpt: 'Syntetisk testkilde. '.repeat(50), excerptTruncated: true },
};
const second = { selected, gate, caps, evidence };
assert.deepEqual(verify(second, now), {
  status:'editorial_fact_check',caseId:id,candidateEventKey:'sak-forklart:'+id,
  thematicCoverage:'requires_editorial_review',reviewOnly:true,autoGenerate:false,
});
for (const bad of [
  { ...second, gate: { ...gate, blocked_keys: ['sak-forklart:'+id] } },
  { ...second, gate: { ...gate, recent_sak_ids: [id] } },
  { ...second, gate: { ...gate, attempts_today: 2 } },
  { ...second, gate: { ...gate, readAt:'2027-01-01T18:44:59Z' } },
  ...[
    { ...evidence, ok: false },
    { ...evidence, candidateEventKey: 'sak-forklart:200610' },
    { ...evidence, nextAction: 'recover_existing' },
    { ...evidence, thematicCoverage: 'verified_novel' },
    { ...evidence, case: { ...evidence.case, sourceState:'closed' } },
    { ...evidence, case: { ...evidence.case, verifiedAt:'2027-01-01T18:44:59Z' } },
    { ...evidence, primarySource: { ...evidence.primarySource, fetchedUrl:'https://not-stortinget.test/' } },
    { ...evidence, primarySource: { ...evidence.primarySource, reference:'Prop. 41 L (2026-2027)' } },
    { ...evidence, primarySource: { ...evidence.primarySource, excerpt:'' } },
    ...Object.keys(zero).map(key => ({ ...evidence, lifecycle: { ...zero, [key]: 1 } })),
  ].map(e => ({ ...second, evidence: e })),
]) assert.equal(verify(bad, now).status, 'hold', JSON.stringify(bad));
assert.equal(verify(second, now + 6 * 60_000).status, 'hold');
console.log('Pending-case editorial fallback: read-only selection and repeat-gate holds passed');

assert.equal(verify({ ...second, selected: { ...selected, selectedAt:'2027-01-01T22:59:59Z' }, gate: { ...gate, oslo_date:'2027-01-02', readAt:'2027-01-01T23:00:01Z' }, evidence: { ...evidence, case: { ...evidence.case, verifiedAt:'2027-01-01T23:00:00Z' } } }, Date.parse('2027-01-01T23:00:01Z')).status,'hold');

const { title: _title, ...summaryCase } = evidence.case;
const { excerpt: _excerpt, ...summaryPrimary } = evidence.primarySource;
const summary = { ...evidence, evidenceFormat: 'compact_verified_source_v1', case: summaryCase,
  primarySource: { ...summaryPrimary, verifiedExcerptChars: _excerpt.length } };
assert.equal(verifySummary({ ...second, evidence: summary }, now).status, 'editorial_fact_check');
assert.equal(verify({ ...second, evidence:summary }, now).status,'hold');
assert.equal(verifySummary(second, now).status, 'hold');
for (const bad of [
  { ...summary, evidenceFormat: 'unverified' },
  { ...summary, case:{ ...summaryCase, title:'raw title' } },
  { ...summary, primarySource:{ ...summary.primarySource, excerpt:'raw excerpt' } },
  { ...summary, primarySource:{ ...summary.primarySource, verifiedExcerptChars:299 } },
  { ...summary, primarySource:{ ...summary.primarySource, verifiedExcerptChars:8001 } },
  { ...summary, lifecycle:{ ...zero, expired:1 } },
]) assert.equal(verifySummary({ ...second, evidence:bad },now).status,'hold');
