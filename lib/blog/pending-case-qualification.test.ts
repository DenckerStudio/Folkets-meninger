import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LinkedBlogCoverageRow } from '@/lib/admin/editorial-insight/official-candidates';
import type { StortingetSakDetail } from '@/lib/stortinget';
import { parseSakDocuments } from '@/lib/stortinget-documents';
import {
  fetchPendingCaseDetail, fetchPendingPrimaryDocument, officialSourceUrl, readOfficialSource,
  type PendingPrimaryDocument,
} from './pending-case-source-reader';
import { parsePendingCaseEvidenceRequest, qualifyPendingCase, type PendingCaseEvidenceDeps } from './pending-case-qualification';

const now = new Date('2027-01-01T12:00:00Z');
const recent = '2026-12-20T12:00:00Z';

// Public metadata independently checked against data.stortinget.no/eksport/sak.
// Document bodies below are synthetic, not scraped HTML or generated articles.
const cases: StortingetSakDetail[] = [
  {
    id: 200610, status: 3, ferdigbehandlet: false,
    tittel: 'Endringer i folketrygdloven  (lovvalg og medlemskap i folketrygden for lokalt ansatte ved norske utenriksstasjoner)',
    henvisning: 'Prop. 41 L (2026-2027)',
    publikasjon_referanse_liste: [{
      eksport_id: null, lenke_tekst: 'Prop. 41 L (2026-2027)',
      lenke_url: 'http://www.regjeringen.no/id/PRP202620270041000DDDEPIS', type: 1, undertype: 'proposisjon',
    }],
  },
  {
    id: 200614, status: 3, ferdigbehandlet: false,
    tittel: 'Representantforslag fra stortingsrepresentantene Marie Sneve Martinussen, Mímir Kristjánsson og Terje Kollbotn om å styrke fagbevegelsen og flytte makt og verdier tilbake til de virkelige verdiskaperne',
    henvisning: 'Dokument 8:90 S (2026-2027)',
    publikasjon_referanse_liste: [{
      eksport_id: 'dok8-202627-090s', lenke_tekst: 'Dokument 8:90 S (2026-2027)',
      lenke_url: '//www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Representantforslag/2026-2027/dok8-202627-090s/',
      type: 2, undertype: null,
    }],
  },
];
const govDocument = 'https://www.regjeringen.no/no/dokumenter/prop.-41-l-20262027/id3197545/';
const stortingDocument = 'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Representantforslag/2026-2027/dok8-202627-090s/';
const primary = (detail: StortingetSakDetail): PendingPrimaryDocument => {
  const url = detail.id === 200610 ? govDocument : stortingDocument;
  return {
    url, fetchedUrl: url,
    text: `${detail.henvisning}\n${detail.tittel}\n${'Syntetisk innhold for å teste identitet og avgrenset kildetekst. '.repeat(200)}`,
  };
};

function depsFor(detail: StortingetSakDetail, posts: LinkedBlogCoverageRow[] | null = []): PendingCaseEvidenceDeps {
  return {
    getCase: async () => ({ id: String(detail.id), title: detail.tittel ?? '', status: 'pending',
      last_updated_at: recent, sak_kind: 'lovsak' }),
    getOfficialCase: async () => detail,
    getOfficialDocument: async () => primary(detail),
    getCoverage: async () => posts,
  };
}
const draft = (patch: Partial<LinkedBlogCoverageRow> = {}): LinkedBlogCoverageRow => ({
  id: 'fake-draft', _status: 'draft', title: 'Testutkast', sourceEvent: null,
  expiredAt: null, review: { state: 'ny' }, relatedSakIds: [], relatedHoringIds: [], sources: [], ...patch,
});
const published = (patch: Partial<LinkedBlogCoverageRow> = {}): LinkedBlogCoverageRow => ({
  ...draft(), _status: 'published', publishedAt: '2026-12-15T12:00:00Z', ...patch,
});

async function run() {
  assert.equal(parsePendingCaseEvidenceRequest({ caseId: '200610' }), '200610');
  for (const value of [{ caseId: 200610 }, { caseId: 'research-topic:X' }, { caseId: '200610', force: true },
    { caseId: '200610', url: 'https://evil.example' }, { caseId: ' 200610' }, null, []]) {
    assert.equal(parsePendingCaseEvidenceRequest(value), null);
  }

  for (const detail of cases) {
    const result = await qualifyPendingCase(String(detail.id), depsFor(detail), now);
    assert.equal(result.ok, true);
    if (!result.ok) continue;
    assert.equal(result.mode, 'editorial_discovery_only');
    assert.equal(result.autoGenerate, false);
    assert.equal(result.case.sourceState, 'pending');
    assert.equal(result.case.reference, detail.henvisning);
    assert.equal(result.candidateEventKey, `sak-forklart:${detail.id}`);
    assert.equal(result.nextAction, 'editorial_fact_check');
    assert.equal(result.thematicCoverage, 'requires_editorial_review');
    assert.ok(result.generationRequires.includes('existing_event_and_same_case_locks'));
    assert.equal(result.primarySource.excerpt.length, 8000);
    assert.equal(result.primarySource.excerptTruncated, true);
  }

  const case1 = cases[0];
  const id = '200610';
  const link = [{ id: 'example::200610' }];
  const coverageCases: [LinkedBlogCoverageRow[], string, string][] = [
    [[draft({ relatedSakIds: link })], 'review_existing', 'pending'],
    [[draft({ sourceEvent: 'sak-forklart:200610', expiredAt: recent })], 'recover_existing', 'expired'],
    [[draft({ sources: [{ label: 'Dokument', url: govDocument + '?ch=2' }], review: { state: 'avvist' } })], 'hold_rejected', 'rejected'],
    [[published({ title: 'Forklaring av Prop. 41 L (2026–2027)' })], 'already_recently_covered', 'recentPublished'],
    [[published({ sourceEvent: 'sak-forklart:200610', publishedAt: '2026-05-01T12:00:00Z' })], 'assess_update', 'olderPublished'],
    [[draft({ relatedSakIds: link, expiredAt: undefined })], 'verify_coverage', 'unknown'],
  ];
  for (const [posts, action, bucket] of coverageCases) {
    const r = await qualifyPendingCase(id, depsFor(case1, posts), now);
    assert.equal(r.ok, true);
    if (!r.ok) continue;
    assert.equal(r.nextAction, action);
    assert.equal(r.lifecycle[bucket as keyof typeof r.lifecycle], 1);
    assert.equal(r.autoGenerate, false);
  }
  const unrelated = await qualifyPendingCase(id, depsFor(case1, [
    draft({ sourceEvent: 'sak-forklart:2006100', relatedSakIds: [{ id: '2006100' }],
      sources: [{ label: 'Prop. 41 L (2025–2026)', url: 'https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=2006100' }] }),
  ]), now);
  assert.equal(unrelated.ok && unrelated.nextAction, 'editorial_fact_check');

  const base = depsFor(case1);
  const failures: [Partial<PendingCaseEvidenceDeps>, string][] = [
    [{ getCase: async () => null }, 'pending_case_not_found'],
    [{ getOfficialCase: async () => null }, 'official_case_unavailable'],
    [{ getOfficialCase: async () => ({ ...case1, id: 2 }) }, 'official_pending_status_not_confirmed'],
    [{ getOfficialCase: async () => ({ ...case1, ferdigbehandlet: true }) }, 'official_pending_status_not_confirmed'],
    [{ getOfficialCase: async () => ({ ...case1, status: 1 }) }, 'official_pending_status_not_confirmed'],
    [{ getOfficialCase: async () => ({ ...case1, status: undefined }) }, 'official_pending_status_not_confirmed'],
    [{ getOfficialCase: async () => ({ ...case1, kortvedtak: 'Vedtatt' }) }, 'official_pending_status_not_confirmed'],
    [{ getOfficialCase: async () => ({ ...case1, publikasjon_referanse_liste: [] }) }, 'primary_document_not_unique'],
    [{ getOfficialDocument: async () => null }, 'primary_document_unavailable'],
    [{ getOfficialDocument: async () => ({ ...primary(case1), text: primary(case1).text.replace('Prop. 41 L', 'Prop. 411 L') }) }, 'primary_document_identity_not_confirmed'],
    [{ getOfficialDocument: async () => ({ ...primary(case1), url: 'https://evil.example/document' }) }, 'primary_document_identity_not_confirmed'],
    [{ getOfficialDocument: async () => ({ ...primary(case1), fetchedUrl: 'https://www.regjeringen.no/no/dokumenter/' }) }, 'primary_document_identity_not_confirmed'],
    [{ getOfficialDocument: async () => ({ ...primary(case1), text: `${case1.henvisning} Folketrygdloven medlemskap utenriksstasjoner. `.repeat(300) }) }, 'primary_document_identity_not_confirmed'],
    [{ getCoverage: async () => null }, 'cms_coverage_unavailable'],
  ];
  for (const [override, reason] of failures) {
    const r = await qualifyPendingCase(id, { ...base, ...override }, now);
    assert.equal(r.ok, false);
    if (r.ok) continue;
    assert.equal(r.reason, reason);
    assert.equal(r.autoGenerate, false);
  }

  assert.equal(officialSourceUrl('http://www.regjeringen.no/id/PRP202620270041000DDDEPIS', true)?.protocol, 'https:');
  for (const invalid of ['http://www.regjeringen.no/id/foo', 'https://www.regjeringen.no.evil.example/',
    'https://user@www.stortinget.no/', 'https://www.stortinget.no:444/', 'file:///etc/passwd']) {
    assert.equal(officialSourceUrl(invalid), null);
  }
  const calls: string[] = [];
  const mockFetch = (res: () => Response): typeof fetch => async (input) => {
    calls.push(String(input)); return res();
  };
  const rejectedRedirect = await readOfficialSource('https://www.stortinget.no/no/test', 'html',
    mockFetch(() => new Response('', { status: 302, headers: { location: 'https://evil.example/' } })));
  assert.equal(rejectedRedirect, null);
  assert.equal(calls.length, 1);
  assert.equal(await readOfficialSource('https://data.stortinget.no/eksport/sak', 'json',
    mockFetch(() => new Response('{}', { headers: { 'content-type': 'text/html' } }))), null);
  assert.equal(await readOfficialSource('https://data.stortinget.no/eksport/sak', 'json',
    mockFetch(() => new Response('x'.repeat(512001), { headers: { 'content-type': 'application/json' } }))), null);

  const detail = await fetchPendingCaseDetail('200614', mockFetch(() =>
    new Response(JSON.stringify(cases[1]), { headers: { 'content-type': 'application/json' } })));
  assert.equal(detail?.id, 200614);
  const doc = parseSakDocuments(cases[1])[0];
  const original = await fetchPendingPrimaryDocument(doc, mockFetch(() =>
    new Response(`<html><script>DO NOT TRUST</script><body><main>${primary(cases[1]).text}</main></body></html>`,
      { headers: { 'content-type': 'text/html' } })));
  assert.ok(original?.fetchedUrl.includes('publikasjonid=dok8-202627-090s'));
  assert.ok(original?.text.includes('Dokument 8:90 S'));
  assert.doesNotMatch(original?.text ?? '', /DO NOT TRUST/);

  const route = readFileSync(join(process.cwd(), 'app/api/ops/blog/pending-case-evidence/route.ts'), 'utf8');
  assert.ok(route.indexOf('verifyOpsSecret(request)') < route.indexOf('await loadPendingCaseEvidence(id)'));
  assert.match(route, /private, no-store/);
  assert.doesNotMatch(route, /createBlogDraft|publishBlog|restoreBlog|generateWithAnswerLlm/);
  console.log('pending-case-qualification.test.ts: ok');
}

void run().catch(error => { console.error(error); process.exitCode = 1; });
