import assert from 'node:assert/strict';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AppensFremtidContent, AppensFremtidPage } from './appens-fremtid-page';
import {
  fetchAppFutureRead, initialAppFutureRead, loadAppFutureSections, parseAppFutureRead,
  requireCompleteAppFutureRows, retryAppFutureRead, type AppFutureReadState,
} from '@/lib/appens-fremtid/read-state';
import type { ChangelogEntry, RoadmapItem, SuggestionRecord } from '@/lib/appens-fremtid/constants';
import { listVotingAppSuggestions } from '@/lib/admin/suggestions';
import { listPublicAppChangelogEntries, listAppRoadmapItems } from '@/lib/admin/app-future';

Object.assign(globalThis,{React});
const suggestion:SuggestionRecord={
  id:'suggestion-fixture',userId:'synthetic-user',title:'Syntetisk forslag',body:'Et fiktivt forslag for lokal testing.',
  category:'funksjon',audience:'alle',status:'new',votingOpen:true,createdAt:'2027-01-01T12:00:00Z',
  handledAt:null,handledBy:null,authorName:null,upCount:2,downCount:1,myVote:null,
};
const changelog:ChangelogEntry={
  id:'change-fixture',title:'Syntetisk endring',body:'En fiktiv endring.',createdAt:'2027-01-01T12:00:00Z',
  publishedAt:'2027-01-01T12:00:00Z',publicationStatus:'published',sourcePr:null,sourcePrNumbers:null,sourcePrMergedAt:null,
  postponedUntil:null,ingestSource:null,reviewNote:null,prUrl:null,adminEditedAt:null,
};
const roadmap:RoadmapItem={id:'roadmap-fixture',title:'Syntetisk veikart',body:'Et fiktivt veikart.',status:'planned',slug:'test',sortOrder:0,createdAt:'2027-01-01T12:00:00Z'};
const render=(tab:Parameters<typeof AppensFremtidContent>[0]['tab'],read:AppFutureReadState)=>
  renderToStaticMarkup(createElement(AppensFremtidContent,{tab,read,pending:false,onVote:()=>{},onRetry:()=>{}}));

async function main() {
  const initial=renderToStaticMarkup(createElement(AppensFremtidPage));
  assert.match(initial,/Henter forslag/);
  assert.match(initial,/Nytt forslag/);
  assert.doesNotMatch(initial,/Ingen forslag til stemming|Kunne ikke hente forslag/);
  assert.match(render('changelog',initialAppFutureRead()),/Henter endringsloggen/);
  assert.doesNotMatch(render('changelog',initialAppFutureRead()),/Ingen endringer ennå/);
  assert.match(render('roadmap',initialAppFutureRead()),/Henter veikartet/);
  assert.doesNotMatch(render('roadmap',initialAppFutureRead()),/Veikartet er tomt/);
  const partial=await loadAppFutureSections({
    suggestions:async()=>{throw new Error('private synthetic failure');},
    changelog:async()=>[changelog],
    roadmap:async()=>[roadmap],
  });
  assert.deepEqual(partial.availability,{suggestions:'unavailable',changelog:'available',roadmap:'available'});
  assert.deepEqual(partial.suggestions,[]);
  assert.deepEqual(partial.changelog,[changelog]);
  assert.deepEqual(partial.roadmap,[roadmap]);
  assert.doesNotMatch(JSON.stringify(partial),/private synthetic failure/);
  const read=parseAppFutureRead(true,partial);
  const failed=render('forslag',read);
  assert.match(failed,/Kunne ikke hente forslag/);
  assert.match(failed,/Prøv igjen/);
  assert.match(failed,/Nytt forslag/);
  assert.doesNotMatch(failed,/Ingen forslag til stemming/);
  assert.match(render('changelog',read),/Syntetisk endring/);
  assert.match(render('roadmap',read),/Syntetisk veikart/);
  assert.doesNotMatch(render('changelog',read),/Kunne ikke hente forslag/);
  const retry=retryAppFutureRead(read);
  assert.equal(retry.suggestions.status,'loading');
  assert.equal(retry.changelog,read.changelog);
  assert.equal(retry.roadmap,read.roadmap);
  assert.match(render('forslag',retry),/Henter forslag/);
  assert.match(render('changelog',retry),/Syntetisk endring/);

  const signal=new AbortController().signal;
  let requests=0;
  const recovered=await fetchAppFutureRead(signal,async(url,init)=>{
    requests++;
    assert.equal(url,'/api/appens-fremtid');
    assert.equal(init.signal,signal);
    assert.equal(init.method,undefined);
    return new Response(JSON.stringify({suggestions:[suggestion],changelog:[changelog],roadmap:[roadmap],
      availability:{suggestions:'available',changelog:'available',roadmap:'available'}}));
  });
  assert.equal(requests,1);
  assert.match(render('forslag',recovered),/Syntetisk forslag/);
  assert.match(render('forslag',recovered),/For \(2\)/);
  assert.doesNotMatch(render('forslag',recovered),/Ingen forslag|Kunne ikke hente/);
  const network=await fetchAppFutureRead(signal,async()=>{throw new Error('synthetic fetch rejection');});
  assert.equal(network.suggestions.status,'error');
  assert.equal(network.changelog.status,'error');
  assert.equal(network.roadmap.status,'error');

  const malformed=await fetchAppFutureRead(signal,async()=>new Response('not-json'));
  assert.equal(malformed.suggestions.status,'error');
  assert.equal(parseAppFutureRead(false,{error:'Du må være logget inn'}).suggestions.status,'error');
  assert.equal(parseAppFutureRead(true,{suggestions:[],changelog:[],roadmap:[],error:'Kunne ikke laste Appens fremtid.'}).roadmap.status,'error');
  assert.equal(parseAppFutureRead(true,{suggestions:[null],changelog:[],roadmap:[],availability:{suggestions:'available',changelog:'available',roadmap:'available'}}).suggestions.status,'error');
  assert.equal(parseAppFutureRead(true,{suggestions:[],changelog:[],availability:{suggestions:'available',changelog:'available',roadmap:'available'}}).roadmap.status,'error');
  const empty=parseAppFutureRead(true,{suggestions:[],changelog:[],roadmap:[],availability:{suggestions:'available',changelog:'available',roadmap:'available'}});
  assert.match(render('forslag',empty),/Ingen forslag til stemming/);
  assert.match(render('changelog',empty),/Ingen endringer ennå/);
  assert.match(render('roadmap',empty),/Veikartet er tomt/);
  assert.doesNotMatch(render('forslag',empty),/Henter forslag|Kunne ikke hente forslag/);
  const legacy=parseAppFutureRead(true,{suggestions:[],changelog:[changelog],roadmap:[]});
  assert.equal(legacy.changelog.status,'ready');

  assert.deepEqual(requireCompleteAppFutureRows([],[],true),[]);
  assert.throws(()=>requireCompleteAppFutureRows(null,[],true));
  assert.throws(()=>requireCompleteAppFutureRows([{}],[],true));
  assert.deepEqual(requireCompleteAppFutureRows(null,[],false),[]);
  // Explicitly remove config before testing the real strict helper guards.
  // No credentials are printed, no RPCs are contacted; restore any existing
  // test environment values afterwards.
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  try {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    await assert.rejects(()=>listVotingAppSuggestions('synthetic-user',{requireAvailable:true}));
    await assert.rejects(()=>listPublicAppChangelogEntries({requireAvailable:true}));
    await assert.rejects(()=>listAppRoadmapItems({requireAvailable:true}));
    assert.deepEqual(await listVotingAppSuggestions('synthetic-user'),[]);
    assert.deepEqual(await listPublicAppChangelogEntries(),[]);
  } finally {
    if(key===undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY=key;
    if(url===undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL; else process.env.NEXT_PUBLIC_SUPABASE_URL=url;
  }
  console.log('appens-fremtid-read.test.tsx: ok');
}
void main().catch(error=>{console.error(error);process.exitCode=1;});
