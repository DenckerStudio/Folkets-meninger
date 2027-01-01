import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  prepareSourceCandidates, shortlistSourceCandidates, qualifySourceCandidate, compareSourceReviewCandidates,
  cacheCasesForSourceReview, cacheHearingsForSourceReview,
  SOURCE_VERIFY_LIMIT, type CompleteRows,
} from './source-candidates';
import { isOfficialSession, readOfficialIssueForReview, readOfficialHearingsForReview } from './source-candidate-official';

const now = new Date('2027-01-01T12:00:00Z');
const recent = '2026-12-28T12:00:00Z';
const older = '2026-12-10T12:00:00Z';
const deadline = '2027-01-05T12:00:00Z';
const laterDeadline = '2027-01-12T12:00:00Z';
const snapshot = (rows: unknown[]): CompleteRows => ({ rows, count: rows.length });
const cachedCase = (id: string, last_updated_at = recent) => ({ id, status:'pending', last_updated_at });
const cachedHearing = (id: string, related_issue_ids: string[], innspillsfrist = deadline) => ({
  id, horing_status:'Aktiv', innspillsfrist, last_synced_at: recent.replace('28','31'), related_issue_ids, sesjon:'2026-2027',
});
const poll = (status: string, issueId='104') => ({ id:'poll-'+status, track:'stortinget', status, stortinget_issue_id:issueId, updated_at:older });
const media = (id: string, url: string, related_issue_ids: string[]) => ({ id, kind:'rss_headline', url, published_at:recent, related_issue_ids });
const liveHearing = (id: number, linked: number[], date=deadline) => ({
  id, horing_status:'Aktiv', innspillsfrist:date, horing_sak_info_liste:linked.map(sak_id => ({sak_id})),
});
const liveCase = (id: number, date=recent) => ({
  id, ferdigbehandlet:false, status:2, korttittel:'Offisiell sak '+id, sist_oppdatert_dato:date,
});
const inputs = {
  cases:snapshot([cachedCase('101'),cachedCase('102',older),cachedCase('103'),cachedCase('104')]),
  hearings:snapshot([cachedHearing('201',['101'],deadline),cachedHearing('202',['102'],laterDeadline),cachedHearing('203',[])]),
  polls:snapshot([poll('archived')]),
  media:snapshot([media('m1','https://www.nrk.no/nyhet',['101']), media('m2','https://nrk.no/annet',['101']),
    media('m3','https://example.no/sak',['101','102'])]),
  now,
};
for (const field of ['cases','hearings','polls','media'] as const) {
  assert.equal(prepareSourceCandidates({...inputs,[field]:null}),null);
  assert.equal(prepareSourceCandidates({...inputs,[field]:{rows:[],count:1}}),null);
}
for (const status of ['draft','open','closed','archived','utløpt']) {
  const prepared=prepareSourceCandidates({...inputs,polls:snapshot([poll(status)])});
  assert.ok(prepared);
  assert.equal(prepared.existingPollCaseCount,1);
  assert.ok(!prepared.cases.some(c=>c.id==='104'));
}
for (const malformed of [poll('unknown'),{...poll('open'),updated_at:'invalid'}, {...poll('open'),updated_at:'2027-01-03'},poll('open','999')]) {
  assert.equal(prepareSourceCandidates({...inputs,polls:snapshot([malformed])}),null);
}
assert.equal(prepareSourceCandidates({...inputs,polls:snapshot([poll('draft'),poll('draft')])}),null);
assert.equal(prepareSourceCandidates({...inputs,media:snapshot([media('x','http://example.no',['101'])])}),null);
assert.equal(prepareSourceCandidates({...inputs,media:snapshot([media('x','https://example.no',['1010'])])}),null);
assert.equal(cacheCasesForSourceReview(snapshot([cachedCase('101','2026-11-01')]),now),null);
assert.equal(cacheHearingsForSourceReview(snapshot([{...cachedHearing('201',['101']),last_synced_at:older}]),now),null);
const prepared=prepareSourceCandidates(inputs);
assert.ok(prepared);
const exactSources=new Map<string, unknown[] | null>([['2026-2027',[liveHearing(201,[101]),liveHearing(202,[102],laterDeadline)]]]);
const shortlist=shortlistSourceCandidates(prepared,exactSources,now);
assert.equal(shortlist.unlinkedHearingCount,1);
assert.deepEqual(shortlist.cases.map(c=>c.id),['101','102','103']);
const first=qualifySourceCandidate(shortlist.cases[0],liveCase(101),now);
assert.ok(first);
assert.equal(first.state,'needs_source_review');
assert.equal(first.autoGenerate,false);
assert.equal(first.evidenceScore,5);
assert.equal(first.officialUpdatedAt,new Date(recent).toISOString());
assert.equal(first.cachedUpdatedAt,new Date(recent).toISOString());
assert.equal(first.verifiedHearings[0].officialUrl,'https://www.stortinget.no/no/Hva-skjer-pa-Stortinget/Horing/horing/?h=201');
assert.equal(first.officialUrl,'https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=101');
assert.deepEqual(first.recordedMedia,{count:3,domainCount:2});
assert.equal(qualifySourceCandidate(shortlist.cases[1],liveCase(102,older),now)?.evidenceScore,3);
assert.equal(qualifySourceCandidate(shortlist.cases[2],liveCase(103),now)?.evidenceScore,2);
assert.doesNotMatch(JSON.stringify(first),/"eligible"|example\.no|nrk\.no|user_id|generation_metadata/);
for (const detail of [
  null,liveCase(999),{...liveCase(101),ferdigbehandlet:true},{...liveCase(101),ferdigbehandlet:undefined},
  {...liveCase(101),status:1},{...liveCase(101),status:99},{...liveCase(101),status:undefined},
  {...liveCase(101),status:'3'},{...liveCase(101),korttittel:' '},
]) assert.equal(qualifySourceCandidate(shortlist.cases[0],detail,now),null);

// A valid old date remains explicitly old, without claiming recent official activity.
const knownOld=qualifySourceCandidate(shortlist.cases[2],liveCase(103,'2026-11-01'),now);
assert.ok(knownOld);
assert.equal(knownOld.officialUpdatedAt,'2026-11-01T00:00:00.000Z');
assert.equal(knownOld.evidenceScore,1);
for (const date of [undefined,null,'','invalid','2027-01-05']) {
  const candidate=qualifySourceCandidate(shortlist.cases[2],{
    ...liveCase(103),sist_oppdatert_dato:date,respons_dato_tid:recent,
  },now);
  assert.ok(candidate);
  assert.equal(candidate.officialUpdatedAt,null);
  assert.equal(candidate.cachedUpdatedAt,new Date(recent).toISOString());
  assert.equal(candidate.evidenceScore,1);
  assert.doesNotMatch(JSON.stringify(candidate.evidence),/oppdatering siste|oppdatert siste/);
}
assert.equal(qualifySourceCandidate({...shortlist.cases[2],last_updated_at:'2026-10-01'},liveCase(103),now),null);

// Real public /eksport/sak metadata verified on 2027-01-01: both have status 3,
// ferdigbehandlet false and *no* sist_oppdatert_dato. The cache/response dates
// below are illustrative test values and are never promoted to official update dates.
const realCases=[
  {id:200610,status:3,ferdigbehandlet:false,
    tittel:'Endringer i folketrygdloven  (lovvalg og medlemskap i folketrygden for lokalt ansatte ved norske utenriksstasjoner)',
    henvisning:'Prop. 41 L (2026-2027)',respons_dato_tid:recent},
  {id:200614,status:3,ferdigbehandlet:false,
    tittel:'Representantforslag fra stortingsrepresentantene Marie Sneve Martinussen, Mímir Kristjánsson og Terje Kollbotn om å styrke fagbevegelsen og flytte makt og verdier tilbake til de virkelige verdiskaperne',
    henvisning:'Dokument 8:90 S (2026-2027)',respons_dato_tid:recent},
];
const realCandidates=realCases.map(detail=>qualifySourceCandidate({
  ...shortlist.cases[2],id:String(detail.id),
},detail,now));
for(const candidate of realCandidates){
  assert.ok(candidate);
  assert.equal(candidate.state,'needs_source_review');
  assert.equal(candidate.autoGenerate,false);
  assert.equal(candidate.officialUpdatedAt,null);
  assert.equal(candidate.evidenceScore,1);
}
const hearingWithoutDate=qualifySourceCandidate(shortlist.cases[0],{
  ...liveCase(101),sist_oppdatert_dato:undefined,respons_dato_tid:recent,
},now);
assert.ok(hearingWithoutDate);
assert.equal(hearingWithoutDate.officialUpdatedAt,null);
assert.equal(hearingWithoutDate.evidenceScore,4);
assert.ok(hearingWithoutDate.evidence.some(item=>item.label.includes('aktiv høring')));
const unknownA=realCandidates[0]!;
const unknownB={...realCandidates[1]!,cachedUpdatedAt:'2026-12-30T12:00:00Z'};
assert.ok(compareSourceReviewCandidates(unknownA,unknownB)<0); // cache recency is not a ranking tie-break
assert.ok(compareSourceReviewCandidates(knownOld,unknownA)<0);
assert.ok(compareSourceReviewCandidates(hearingWithoutDate,knownOld)<0);

for (const source of [
  null,
  [liveHearing(999,[101])],
  [liveHearing(201,[101,105])],
  [liveHearing(201,[102])],
  [{...liveHearing(201,[101]),horing_status:'Avlyst'}],
  [liveHearing(201,[101],'2026-12-31')],
  [{...liveHearing(201,[101]),innspillsfrist:undefined,anmodningsfrist_dato_tid:deadline}],
  [liveHearing(201,[101]),liveHearing(201,[101])],
]) {
  const held=shortlistSourceCandidates(prepared,new Map([['2026-2027',source]]),now);
  assert.ok(!held.cases.some(c=>c.id==='101'));
  assert.ok(held.unverifiedHearingCaseCount>=1);
}
const many=prepareSourceCandidates({
  cases:snapshot(Array.from({length:40},(_,i)=>cachedCase(String(i+1000)))),
  hearings:snapshot([]),polls:snapshot([]),media:snapshot([]),now,
});
assert.ok(many);
const bounded=shortlistSourceCandidates(many,new Map(),now);
assert.equal(bounded.cases.length,SOURCE_VERIFY_LIMIT);
assert.equal(bounded.unexaminedCaseCount,40-SOURCE_VERIFY_LIMIT);
assert.equal(prepareSourceCandidates({...inputs,cases:{rows:[],count:81}}),null);

async function testOfficialFetch() {
  assert.equal(isOfficialSession('2026-2027'),true);
  assert.equal(isOfficialSession('2026-2029'),false);
  const urls: string[]=[];
  const mock: typeof fetch=async (url,init)=>{
    urls.push(String(url));
    assert.equal(init?.cache,'no-store');
    assert.equal(init?.redirect,'error');
    assert.equal(init?.method,'GET');
    const source=new URL(String(url));
    assert.equal(source.hostname,'data.stortinget.no');
    if(source.pathname==='/eksport/sak') return Response.json(liveCase(101));
    return Response.json({horinger_liste:[liveHearing(201,[101])]});
  };
  const signal=AbortSignal.timeout(1000);
  assert.deepEqual(await readOfficialIssueForReview('101',signal,mock),liveCase(101));
  assert.deepEqual(await readOfficialHearingsForReview('2026-2027',signal,mock),[liveHearing(201,[101])]);
  assert.equal(await readOfficialIssueForReview('https://example.com',signal,mock),null);
  assert.equal(await readOfficialHearingsForReview('evil',signal,mock),null);
  assert.equal(urls.length,2);
  assert.equal(await readOfficialHearingsForReview('2026-2027',signal,async()=>Response.json({horinger_liste:[{id:201},{id:201}]})),null);
  assert.equal(await readOfficialHearingsForReview('2026-2027',signal,async()=>Response.json({missing:[]})),null);
  assert.equal(await readOfficialIssueForReview('101',signal,async()=>new Response('upstream error',{status:502})),null);
}

async function main(){
  await testOfficialFetch();
  const loader=readFileSync(join(process.cwd(),'lib/admin/poll-threshold/load-source-candidates.ts'),'utf8');
  assert.match(loader,/import 'server-only'/);
  assert.match(loader,/select\('id,track,status,stortinget_issue_id,updated_at', \{ count: 'exact' \}\)/);
  assert.match(loader,/const latestPolls = await readPolls\(issueIds\)/);
  assert.doesNotMatch(loader,/\.insert\(|\.upsert\(|\.update\(|\.delete\(|\.rpc\(|dispatchNotification|citizen_opinions|issue_stances|user_vote_receipts/);
  const section=readFileSync(join(process.cwd(),'components/admin/sak-poll/source-poll-candidates-section.tsx'),'utf8');
  assert.doesNotMatch(section,/onClick=|<button|<form|fetch\(/);
  assert.match(section,/Offisiell oppdateringsdato er ikke kjent/);
  assert.match(section,/ikke en verifisert offisiell dato/);
  assert.match(section,/Ukjent dato gir ingen aktualitetspoeng/);
  const page=readFileSync(join(process.cwd(),'apps/admin/app/dashboard/admin/innhold/sak-avstemninger/page.tsx'),'utf8');
  assert.ok(page.indexOf('await requireAdminPage(')<page.indexOf('<SourcePollCandidatesSection'));
  assert.match(page,/<AdminPollThresholdCandidatesPanel candidates=\{candidates\}/);
  console.log('source-candidates.test.ts: ok');
}
void main();
