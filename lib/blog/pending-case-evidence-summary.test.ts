import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { qualifyPendingCase } from './pending-case-qualification';
import { toPendingCaseEvidenceSummary } from './pending-case-evidence-summary';

const counts = { recentPublished: 0, olderPublished: 0, pending: 0, expired: 0, rejected: 0, unknown: 0 };
const raw = {
  ok:true, mode:'editorial_discovery_only', autoGenerate:false, candidateEventKey:'sak-forklart:200614',
  case:{id:'200614',title:'SENSITIVE_TEST_TITLE',sourceState:'pending',reference:'Dokument 8:90 S (2026-2027)',
    officialUrl:'https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=200614',
    registeredUpdateDate:'2026-12-29T12:00:00Z',verifiedAt:'2027-01-01T12:00:00Z',private:'PRIVATE_CASE_META'},
  primarySource:{url:'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Representantforslag/2026-2027/dok8-202627-090s/',
    fetchedUrl:'https://data.stortinget.no/eksport/publikasjon?publikasjonid=dok8-202627-090s&format=html',documentKind:'representantforslag',
    reference:'Dokument 8:90 S (2026-2027)',excerpt:'RAW_SOURCE_TEST'.repeat(50),excerptTruncated:false,
    private:'PRIVATE_PRIMARY_META'},
  lifecycle:{...counts,rows:['CMS_PRIVATE_ID']},matchedBy:{linkedCase:0,exactEvent:0,officialCitation:0,reference:0,exactTitle:0},
  nextAction:'editorial_fact_check',thematicCoverage:'requires_editorial_review',
  generationRequires:['editorial_review','existing_daily_caps','existing_event_and_same_case_locks','repeat_current_cms_check'],
  private:'PRIVATE_ROOT_META',
} as unknown as Awaited<ReturnType<typeof qualifyPendingCase>>;
const result = toPendingCaseEvidenceSummary(raw);
assert.equal(result.ok,true);
if (!result.ok) throw Error('unexpected failure');
assert.deepEqual(Object.keys(result).sort(),[
  'ok','mode','evidenceFormat','autoGenerate','candidateEventKey','case','primarySource','lifecycle','nextAction','thematicCoverage',
].sort());
assert.deepEqual(Object.keys(result.case).sort(),['id','sourceState','reference','officialUrl','registeredUpdateDate','verifiedAt'].sort());
assert.deepEqual(Object.keys(result.primarySource).sort(),['url','fetchedUrl','documentKind','reference','verifiedExcerptChars','excerptTruncated'].sort());
assert.deepEqual(result.lifecycle,counts);
assert.equal(result.primarySource.verifiedExcerptChars,750);
assert.equal(result.autoGenerate,false);
for (const secret of ['RAW_SOURCE_TEST','PRIVATE_CASE_META','PRIVATE_PRIMARY_META','PRIVATE_ROOT_META','CMS_PRIVATE_ID','SENSITIVE_TEST_TITLE']) {
  assert.equal(JSON.stringify(result).includes(secret),false);
}
for (const status of [404,409,502,503] as const) {
  const failure = {ok:false as const,status,reason:'test_hold',autoGenerate:false as const};
  assert.deepEqual(toPendingCaseEvidenceSummary({...failure,private:'PRIVATE_META'} as typeof failure),failure);
}
const route=readFileSync('app/api/ops/blog/pending-case-evidence-summary/route.ts','utf8');
assert.ok(route.indexOf('verifyOpsSecret(request)') < route.indexOf('request.json()'));
assert.ok(route.indexOf('parsePendingCaseEvidenceRequest(await request.json()') < route.indexOf('await loadPendingCaseEvidence(id)'));
assert.match(route,/if \(!auth.ok\) return/);
assert.match(route,/if \(!id\) return/);
assert.match(route,/Cache-Control': 'private, no-store'/);
assert.match(route,/result.ok \? 200 : result.status/);
console.log('Compact pending-case qualification projection checks passed');
