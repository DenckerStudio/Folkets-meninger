import assert from 'node:assert/strict';
import { buildSakPartyPromiseSourceFilter, filterPartyPromisesForSak } from '@/lib/party-promises/topic-match';
import type { OfficialRelatedEvidence } from '@/lib/sak/official-related-evidence';

const context: OfficialRelatedEvidence = {
  issueId:'200614', officialTitle:'Representantforslag om å styrke fagbevegelsen og flytte makt og verdier tilbake til de virkelige verdiskaperne',
  passages:[{documentId:'synthetic',documentTitle:'Syntetisk dokument',sourceUrl:'https://www.stortinget.no/no/Saker-og-publikasjoner/',quote:'Fagbevegelsen og arbeidstakerrettigheter må styrkes.'}],
};

const filter=buildSakPartyPromiseSourceFilter(context.officialTitle);
assert.ok(filter?.includes('promise_text.ilike.%fagbeveg%'));
assert.doesNotMatch(filter??'',/summary|program_title|chapter|topic_tags|myndighet/);
assert.equal(buildSakPartyPromiseSourceFilter('Representantforslag om å sikre norske rettigheter'), null);

const source_url='https://example.no/partiprogram.pdf';
const rows = [
  { id:'genuine-synthetic', promise_text:'Samarbeide med fagbevegelsen om arbeidstakerrettigheter.', source_url, topic_tags:[] },
  { id:'generic-tag', promise_text:'Mer støtte til borettslag.', source_url, topic_tags:['fagbevegelsen'], summary:'fagbevegelsen og arbeidstakerrettigheter' },
  { id:'observed-unrelated-quote', promise_text:'Gjennomføre prøveordninger der unge opp til 30 år som står utenfor arbeid og utdanning,får inntektssikring i form av ungdomslønn.', source_url, topic_tags:['arbeid'] },
  { id:'single-anchor', promise_text:'Styrke fagbevegelsen.', source_url, topic_tags:['fagbevegelsen'] },
  { id:'broken-source', promise_text:'Samarbeide med fagbevegelsen om arbeidstakerrettigheter.', source_url:'javascript:alert(1)', topic_tags:[] },
];
const selected=filterPartyPromisesForSak(rows,context);
assert.deepEqual(selected.map(row=>row.id),['genuine-synthetic']);
assert.ok(selected[0].evidence.terms.length>=2);
assert.ok(selected[0].evidence.passage);
assert.equal(selected[0].evidence.programQuote, rows[0].promise_text);
assert.deepEqual(filterPartyPromisesForSak(rows,{...context,passages:[]}),[]);
console.log('lib/party-promises/topic-match.test.ts ok');
