import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { PENSION_REVIEW as r, STATUS_VALID_MS, confirmContextModule, pensionContributionExample, reviewedContextCandidate } from './contextual-module';
import { contextFixture, FIXTURE_NOW } from './contextual-module-fixture';
import { loadRegisteredContextModule } from './contextual-module-loader';
const input = contextFixture();
test('exact case and source-bound reviewed point require fresh explicit pending status', () => {
  assert.equal(reviewedContextCandidate(input, FIXTURE_NOW), r);
  assert.equal(confirmContextModule(input, input.detail, FIXTURE_NOW, FIXTURE_NOW)?.expiresAtMs, FIXTURE_NOW + STATUS_VALID_MS);
  for (const scenario of ['unrelated','unknown','contradictory','wrong-source']) {
    assert.equal(confirmContextModule(contextFixture(scenario), input.detail, FIXTURE_NOW,FIXTURE_NOW), null, scenario);
  }
  for (const fresh of [null, {...input.detail,status:1}, {...input.detail,status:undefined}, {...input.detail,ferdigbehandlet:undefined}, {...input.detail,ferdigbehandlet:true}, {...input.detail,vedtakstekst:'Vedtak'}, {...input.detail,innstillingstekst:'Innstilling'}, {...input.detail,henvisning:'Dokument 8:91 S (2026-2027)'}, {...input.detail,id:200615}, {...input.detail,publikasjon_referanse_liste:[]}, {...input.detail,tittel:'Changed'}]) {
    assert.equal(confirmContextModule(input, fresh, FIXTURE_NOW,FIXTURE_NOW),null);
  }
  assert.equal(confirmContextModule(input,input.detail,FIXTURE_NOW-STATUS_VALID_MS,FIXTURE_NOW),null);
  assert.equal(confirmContextModule(input,input.detail,FIXTURE_NOW+1,FIXTURE_NOW),null);
  assert.equal(confirmContextModule(input,input.detail,r.reviewUntil,r.reviewUntil),null);
  assert.equal(confirmContextModule(input,input.detail,r.gReviewUntil,r.gReviewUntil),null);
  const wrongQuote = contextFixture(); wrongQuote.evidence!.passages[0].quote = 'Forslaget gjelder andre prosenter. '+r.quote;
  assert.equal(reviewedContextCandidate(wrongQuote,FIXTURE_NOW),null);
});
test('one bounded no-store official read for eligible case; none for others', async () => {
  let calls=0;
  const fetcher: typeof fetch = async (source,init) => {
    calls++;
    const u=new URL(String(source)); assert.equal(u.hostname,'data.stortinget.no'); assert.equal(u.searchParams.get('sakid'),'200614');
    assert.equal(init?.redirect,'error');assert.equal(init?.cache,'no-store'); assert.ok(init?.signal);
    return new Response(JSON.stringify(input.detail),{headers:{'content-type':'application/json'}});
  };
  for (const scenario of ['unrelated','unknown','contradictory','wrong-source']) assert.equal(await loadRegisteredContextModule(contextFixture(scenario),fetcher,()=>FIXTURE_NOW),null);
  assert.equal(calls,0);
  assert.ok(await loadRegisteredContextModule(input,fetcher,()=>FIXTURE_NOW)); assert.equal(calls,1);
  calls=0;
  assert.equal(await loadRegisteredContextModule(input,async ()=>{calls++;return new Response(null,{status:302,headers:{location:'https://data.stortinget.no/other'}})},()=>FIXTURE_NOW),null); assert.equal(calls,1);
  assert.equal(await loadRegisteredContextModule(input, async()=>{throw new Error('offline')},()=>FIXTURE_NOW),null);
});
test('integer øre calculation, official G limit, no invalid amounts', () => {
  assert.deepEqual(pensionContributionExample(r,'500 000'),{earnings:500000,basis:500000,cap:1638588,currentOre:1000000,proposedOre:2000000,differenceOre:1000000});
  assert.equal(pensionContributionExample(r,'9999999')?.basis,1638588);
  assert.equal(pensionContributionExample(r,'1')?.currentOre,2);
  assert.equal(pensionContributionExample(r,'0')?.differenceOre,0);
  for(const value of ['','-1','1.5','1,5','x','1e6','1234567890123']) assert.equal(pensionContributionExample(r,value),null);
});
test('actual case entry removes generic impact components without changing API', () => {
  const page=readFileSync('app/dashboard/sak/[id]/page.tsx','utf8');
  const deferred=readFileSync('app/dashboard/sak/[id]/sak-page-deferred.tsx','utf8');
  assert.ok(page.includes('loadRegisteredContextModule('));
  assert.ok(page.indexOf('<SakContextualModule')<page.indexOf('<StanceSection'));
  assert.doesNotMatch(deferred,/SakTabImpactCalculator|SakImpactExcerpt/);
  assert.match(deferred,/new Set<SakPageTabId>\(\['konsekvens'\]\)/);
  assert.match(deferred,/konsekvens=\{null\}/);
});

test('the entire personal calculation and derived results are excluded from session replay', () => {
  const component = readFileSync('components/sak/sak-contextual-module.tsx', 'utf8');
  const replayConfig = readFileSync('lib/analytics/rybbit-masking.ts', 'utf8');
  assert.match(component, /<section id=\{CONTEXT_MODULE_ANCHOR\}[^>]*data-fm-rybbit-block=""[^>]*className="rr-block /);
  assert.match(replayConfig, /\.rr-block,\[data-fm-rybbit-block\]/);
  assert.doesNotMatch(component, /localStorage|sessionStorage|fetch\(|trackAnalytics|data-umami-event/);
});
