import assert from 'node:assert/strict';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  currentPartikartetRead,
  partikartetMainReadKey,
  partikartetPairReadKey,
  partikartetResponseMatchesQuery,
  validatePartikartetPairDetail,
  type PartikartetReadState,
} from '@/lib/partikartet/read-state';
import type { PartikartetPairDetail } from '@/lib/partikartet/types';
import { PartikartetEnighetskart } from './partikartet-enighetskart';
import { PartikartetPairEvidence, PairSheetStats } from './partikartet-pair-sheet';

Object.assign(globalThis,{React});
const filter1='period=current_session&committee=Eksempelkomiteen';
const filter2='period=all&committee=Eksempelkomiteen';
const serverFilters={period:'current_session' as const,sessionId:'2026-2027',committee:'Eksempelkomiteen',topic:null};
assert.equal(partikartetResponseMatchesQuery(serverFilters,filter1),true);
assert.equal(partikartetResponseMatchesQuery(serverFilters,filter2),false);
assert.equal(partikartetResponseMatchesQuery(serverFilters,filter1+'&session=2026-2027'),true);
assert.equal(partikartetResponseMatchesQuery(serverFilters,filter1+'&session=2025-2026'),false);
assert.equal(partikartetResponseMatchesQuery({...serverFilters,topic:'Annet tema'},filter1),false);
assert.equal(partikartetResponseMatchesQuery({...serverFilters,committee:null},filter1),false);
assert.equal(partikartetResponseMatchesQuery(null,filter1),false);
const detail:PartikartetPairDetail={
  partyA:'A', partyB:'H', stats:{comparable:4,agree:3,agreementPercent:75},
  agreedExamples:[{issueId:'12345',sakTitle:'Syntetisk eksempel der A og H stemte likt',voteringId:'v1',voteringTema:'Eksempel',votedAtIso:'2027-01-01T12:00:00Z',partyA:'A',partyB:'H',voteA:'for',voteB:'for'}],
  disagreedExamples:[{issueId:'12346',sakTitle:'Syntetisk eksempel der H og A stemte ulikt',voteringId:'v2',voteringTema:'Eksempel',votedAtIso:'2027-01-01T12:00:00Z',partyA:'H',partyB:'A',voteA:'mot',voteB:'for'}],
};

const mainReady:PartikartetReadState<string>={key:partikartetMainReadKey(filter1,0),status:'ready',data:'main for filter 1'};
assert.equal(currentPartikartetRead(mainReady,partikartetMainReadKey(filter1,0)).status,'ready');
assert.equal(currentPartikartetRead(mainReady,partikartetMainReadKey(filter2,0)).status,'loading');
assert.equal(currentPartikartetRead(mainReady,partikartetMainReadKey(filter1,1)).status,'loading');
const pairReady:PartikartetReadState<PartikartetPairDetail>={key:partikartetPairReadKey(filter1,'A','H',0),status:'ready',data:detail};
assert.equal(currentPartikartetRead(pairReady,partikartetPairReadKey(filter1,'A','H',0)).status,'ready');
assert.equal(currentPartikartetRead(pairReady,partikartetPairReadKey(filter1,'A','FrP',0)).status,'loading');
assert.equal(currentPartikartetRead(pairReady,partikartetPairReadKey(filter2,'A','H',0)).status,'loading');
assert.equal(currentPartikartetRead(pairReady,partikartetPairReadKey(filter1,'H','A',0)).status,'loading');
assert.equal(currentPartikartetRead(pairReady,partikartetPairReadKey(filter1,'A','H',1)).status,'loading');
const failed={key:partikartetPairReadKey(filter1,'A','H',0),status:'error' as const,message:'Kunne ikke hente'};
assert.equal(currentPartikartetRead(failed,failed.key).status,'error');
assert.equal(currentPartikartetRead(failed,partikartetPairReadKey(filter2,'A','H',0)).status,'loading');

assert.deepEqual(validatePartikartetPairDetail(detail,'A','H'),{ok:true,detail});
assert.deepEqual(validatePartikartetPairDetail(detail,'H','A'),{ok:true,detail});
assert.deepEqual(validatePartikartetPairDetail(detail,'A','FrP'),{ok:false});
assert.deepEqual(validatePartikartetPairDetail({...detail,stats:{...detail.stats,agreementPercent:99}},'A','H'),{ok:false});
assert.deepEqual(validatePartikartetPairDetail({...detail,agreedExamples:[{...detail.agreedExamples[0],partyB:'FrP'}]},'A','H'),{ok:false});
assert.deepEqual(validatePartikartetPairDetail({...detail,agreedExamples:[{...detail.agreedExamples[0],voteB:'mot'}]},'A','H'),{ok:false});
assert.deepEqual(validatePartikartetPairDetail(null,'A','H'),{ok:true,detail:null});
assert.deepEqual(validatePartikartetPairDetail(undefined,'A','H'),{ok:false});

const evidence=(props:Parameters<typeof PartikartetPairEvidence>[0])=>renderToStaticMarkup(createElement(PartikartetPairEvidence,props));
assert.match(evidence({detail,loading:false}),/href="\/dashboard\/sak\/12345"/);
assert.match(evidence({detail,loading:false}),/Arbeiderpartiet: For · Høyre: For/);
assert.match(evidence({detail,loading:false}),/Høyre: Mot · Arbeiderpartiet: For/);
const loading=evidence({detail,loading:true});
assert.match(loading,/Henter eksempelvoteringer/);
assert.doesNotMatch(loading,/Syntetisk eksempel|For få/);
const error=evidence({detail,loading:false,error:'Svar for valgt partipar kunne ikke bekreftes.',onRetry:()=>{}});
assert.match(error,/Kunne ikke laste eksempelvoteringer/);
assert.match(error,/Prøv igjen/);
assert.doesNotMatch(error,/Syntetisk eksempel|Ingen eksempelvoteringer/);
const empty=evidence({detail:{...detail,agreedExamples:[],disagreedExamples:[]},loading:false});
assert.match(empty,/Ingen eksempelvoteringer/);
assert.doesNotMatch(empty,/Kunne ikke laste/);
assert.match(evidence({detail:null,loading:false}),/Ingen detaljer tilgjengelig/);

const stats=(props:Parameters<typeof PairSheetStats>[0])=>renderToStaticMarkup(createElement(PairSheetStats,props));
assert.match(stats({stats:detail.stats}),/75%/);
assert.match(stats({stats:{comparable:2,agree:1,agreementPercent:null}}),/For få felles voteringer \(2; minst 3/);
assert.match(stats({stats:null,loading:true}),/Henter tall/);
assert.match(stats({stats:null}),/Sammenligningstall ikke tilgjengelig/);
assert.match(stats({stats:{comparable:4,agree:3,agreementPercent:null}}),/Sammenligningstall ikke tilgjengelig/);
assert.doesNotMatch(stats({stats:null}),/For få|0 felles/);
const mobile=renderToStaticMarkup(createElement(PartikartetEnighetskart,{
  partyIds:['A','H','FrP'],matrix:{'A:H':detail.stats},selectedA:'H',selectedB:'A',onSelectPair:()=>{},
}));
const selectors=mobile.match(/<select[\s\S]*?<\/select>/g) ?? [];
assert.equal(selectors.length,2);
assert.match(selectors[0],/value="H" selected=""/);
assert.match(selectors[1],/value="A" selected=""/);
const noParties=renderToStaticMarkup(createElement(PartikartetEnighetskart,{
  partyIds:[],matrix:{},selectedA:null,selectedB:null,onSelectPair:()=>{},
}));
assert.match(noParties,/Velg to ulike partier/);
assert.doesNotMatch(noParties,/Se detaljer|0 felles voteringer/);
console.log('partikartet-pair-evidence.test.tsx: ok');
