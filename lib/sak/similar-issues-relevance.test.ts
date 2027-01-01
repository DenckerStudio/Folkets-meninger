import assert from 'node:assert/strict';
import { similarIssueEvidence } from './similar-issues-relevance';
import { topicExcerptEvidence } from '@/lib/search/topic-relevance-evidence';
const current = {sakKind:'representantforslag' as const, komite:'Arbeids- og sosialkomiteen', emner:[] as string[]};
const title='Representantforslag om å styrke fagbevegelsen og arbeidsrettighetene';
for (const candidateTitle of ['Representantforslag om å tillate kommunene å regulere bruk av elektriske sparkesykler på fortau','Representantforslag om å bevare Flytoget','Representantforslag om terskelverdier for revisjon av stiftelser']) {
  assert.deepEqual(similarIssueEvidence({currentTitle:title,candidateTitle,current,candidate:current}),[]);
}
assert.deepEqual(similarIssueEvidence({currentTitle:title,candidateTitle:'Forslag om fagbevegelse og arbeidsrettigheter i Norge',current,candidate:current}),['Felles nøkkelord: fagbevegelsen, arbeidsrettighetene']);
assert.deepEqual(similarIssueEvidence({currentTitle:title,candidateTitle:'Representantforslag om å kutte sykefravær, ikke sykelønn',current:{...current,emner:['Arbeidsliv']},candidate:{...current,emner:['arbeidsliv']}}),['Samme emne: arbeidsliv']);
assert.deepEqual(similarIssueEvidence({currentTitle:title,candidateTitle:'Representantforslag om valgloven',current:{...current,emner:['Lovgivning']},candidate:{...current,emner:['Lovgivning']}}),[]);
assert.deepEqual(topicExcerptEvidence({title,candidateTitle:'Forslag om fagbevegelse og arbeidsrettigheter',excerpt:'Stortinget åpnet en debatt om Nobelkomitéen.'}),[]);
assert.deepEqual(topicExcerptEvidence({title,candidateTitle:'Forslag om fagbevegelse og arbeidsrettigheter',excerpt:'Reglene om fagbevegelsen og arbeidsrettighetene i norske virksomheter.'}),['fagbevegelsen','arbeidsrettighetene']);
console.log('similar-issues-relevance.test.ts: ok');
