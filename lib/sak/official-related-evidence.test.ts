import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { StortingetSakDetail } from '@/lib/stortinget';
import {
  exactOfficialCaseTitle, officialPrimaryRefs, bindOfficialSourcePassages, officialRelatedCaseMatch, officialPartyPromiseMatch,
  type OfficialRelatedEvidence,
} from './official-related-evidence';
import { buildPublishedSimilarIssueLinks } from '@/lib/issue-content-drafts/similar-issue-links';

// Exact public official titles from data.stortinget.no/eksport/sak?sakid={id}&format=json,
// checked 2027-01-01. App display labels were observed on case 200614 but are not evidence.
const currentTitle = 'Representantforslag fra stortingsrepresentantene Marie Sneve Martinussen, Mímir Kristjánsson og Terje Kollbotn om å styrke fagbevegelsen og flytte makt og verdier tilbake til de virkelige verdiskaperne';
const genuineTitle = 'Representantforslag fra stortingsrepresentantene Anna Molberg, Amalie Gunnufsen, Erlend Svardal Bøe, Margret Hagerup, Henrik Asheim, Henrik Gottfries Kierulf og Mahmoud Farahmand om regler for innleie av arbeidskraft';
const wrong = [
  { id: '104480', title: 'Endringer i plan- og bygningsloven (planbestemmelser om borettslag)' },
  { id: '105078', title: 'Representantforslag fra stortingsrepresentantene Aleksander Stokkebø, Amalie Gunnufsen, Erlend Svardal Bøe, Ove Trellevik, Margret Hagerup og Kari Sofie Bjørnsen om en ny petroleumsmelding om utvikling og forutsigbarhet for Norges største næring' },
  { id: '105259', title: 'Representantforslag fra stortingsrepresentantene Ine Eriksen Søreide, Peter Frølich, Trond Helleland, Anne Kristine Linnestad, Erlend Larsen og Mahmoud Farahmand om å styrke norske myndigheters kapasitet til å oppdage og avbryte uautorisert droneflyvning' },
];
const ref = 'dok8-202627-090s';
const source = 'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Representantforslag/2026-2027/dok8-202627-090s/';
// Actual contiguous proposal sentence, checked on the exact official publication.
const genuineQuote = 'Stortinget ber regjeringen fremme forslag om forbud mot innleie av arbeidskraft fra virksomheter som ikke er produksjonsbedrifter, på byggeplasser i Stavanger, Trondheim og Bergen.';
const detail: StortingetSakDetail = {
  id: 200614, tittel: currentTitle,
  publikasjon_referanse_liste: [
    { eksport_id: ref, lenke_tekst: 'Dokument 8:90 S (2026-2027)', lenke_url: source, type: 2 },
    { eksport_id: 'refs-202627-10-10', lenke_tekst: 'Referat', lenke_url: 'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Referater/Stortinget/2026-2027/refs-202627-10-10/', type: 10 },
    { eksport_id: 'dok8-202627-091s', lenke_tekst: 'Ugyldig', lenke_url: 'https://evil.example/no/Saker-og-publikasjoner/Publikasjoner/Representantforslag/2026-2027/dok8-202627-091s/', type: 2 },
  ],
};
assert.equal(exactOfficialCaseTitle('200614', detail.id, currentTitle), currentTitle);
assert.equal(exactOfficialCaseTitle('200614', 200615, currentTitle), null);
assert.equal(exactOfficialCaseTitle('research-topic:abc', 0, currentTitle), null);
assert.equal(exactOfficialCaseTitle('200614', 200614, null), null);
const refs = officialPrimaryRefs('200614', detail);
assert.equal(refs.length, 1);
assert.equal(refs[0].id, ref);
assert.equal(refs[0].sourceUrl, source);

// Synthetic ingestion metadata; only the quote above is real source text.
const hash = 'a'.repeat(64);
const row = { issue_id: '200614', document_id: ref, source_url: source, ingest_status: 'ready', content_hash: hash, text_excerpt: null };
const chunk = { issue_id: '200614', document_id: ref, content: genuineQuote, hearing_document_id: null,
  metadata: { issue_id: '200614', document_id: ref, document_kind:'representantforslag', content_hash: hash, source_url: source } };
const passages = bindOfficialSourcePassages({ issueId: '200614', refs, documents: [row], chunks: [chunk] });
assert.equal(passages.length, 1);
assert.equal(passages[0].quote, genuineQuote);
assert.equal(passages[0].sourceUrl, source);
const context: OfficialRelatedEvidence = { issueId:'200614', officialTitle:currentTitle, passages };
const genuine = officialRelatedCaseMatch(context, genuineTitle);
assert.ok(genuine?.terms.includes('innleie'));
assert.ok(genuine?.terms.includes('arbeidskraft'));
assert.equal(genuine?.passage?.quote,genuineQuote);
for (const item of wrong) assert.equal(officialRelatedCaseMatch(context,item.title),null);
assert.equal(officialRelatedCaseMatch({...context,passages:[]},genuineTitle),null);
assert.ok(officialRelatedCaseMatch({...context,passages:[]},'Forslag om fagbevegelsen og verdiskaperne i Norge'));
for (const bad of [
  {...chunk, issue_id:'200615'},
  {...chunk, document_id:'refs-202627-10-10'},
  {...chunk, hearing_document_id:'hearing:unknown'},
  {...chunk, metadata:{...chunk.metadata, issue_id:'200615'}},
  {...chunk, metadata:{...chunk.metadata, content_hash:'b'.repeat(64)}},
  {...chunk, metadata:{...chunk.metadata, source_url:'https://evil.example/'}},
  {...chunk, metadata:{...chunk.metadata, document_kind:'referat'}},
  {...chunk, metadata:null},
]) assert.deepEqual(bindOfficialSourcePassages({issueId:'200614',refs,documents:[row],chunks:[bad]}),[]);
assert.deepEqual(bindOfficialSourcePassages({issueId:'200614',refs,documents:[{...row,source_url:'https://evil.example/'}],chunks:[chunk]}),[]);
assert.deepEqual(bindOfficialSourcePassages({issueId:'200614',refs,documents:[row,row],chunks:[chunk]}),[]);
assert.equal(bindOfficialSourcePassages({issueId:'200614',refs,documents:[{...row,text_excerpt:genuineQuote}],chunks:[]})[0].quote,genuineQuote);
const selection = buildPublishedSimilarIssueLinks(
  context, ['200614','105527',...wrong.map(r=>r.id),'research-topic:abc'],
  [
    {id:'105527',official_id:105527,official_title:genuineTitle},
    ...wrong.map(r=>({id:r.id,official_id:r.id,official_title:r.title})),
    {id:'200614',official_id:200614,official_title:currentTitle},
  ],
);
assert.deepEqual(selection.map(row=>row.id),['105527']);
assert.equal(selection[0].title,genuineTitle);
assert.equal(selection[0].evidence.passage?.quote,genuineQuote);
assert.deepEqual(buildPublishedSimilarIssueLinks(context,['105527'],[{id:'105527',official_id:104480,official_title:genuineTitle}]),[]);
assert.deepEqual(buildPublishedSimilarIssueLinks(context,['105527'],[{id:'105527',official_id:105527,official_title:null}]),[]);
assert.deepEqual(buildPublishedSimilarIssueLinks(context,['105527'],[{id:'105527',official_id:105527,official_title:genuineTitle},{id:'105527',official_id:105527,official_title:genuineTitle}]),[]);

// Synthetic source wording tests: a broad program tag or a single topic word is not evidence.
const syntheticPassage = {...passages[0],quote:'Fagbevegelsen og arbeidstakerrettigheter må styrkes.'};
const syntheticContext = {...context,passages:[syntheticPassage]};
assert.ok(officialPartyPromiseMatch(syntheticContext,'Samarbeide med fagbevegelsen om arbeidstakerrettigheter.'));
assert.equal(officialPartyPromiseMatch(syntheticContext,'Mer arbeid og utdanning til ungdom.'),null);
assert.equal(officialPartyPromiseMatch(context,'Styrke innleie av arbeidskraft.'),null); // no official-title anchor
assert.equal(officialPartyPromiseMatch(context,'Samarbeide med fagbevegelsen.'),null);
assert.equal(officialPartyPromiseMatch(syntheticContext,'Fagbevegelsen. Arbeidstakerrettigheter.'),null);
const loader = readFileSync(join(process.cwd(),'lib/sak/official-related-evidence.server.ts'),'utf8');
assert.doesNotMatch(loader,/\.insert\(|\.update\(|\.upsert\(|\.delete\(|triggerAi/);
assert.match(loader,/\.eq\('issue_id', issueId\)\.in\('document_id', ids\)/);
const page = readFileSync(join(process.cwd(),'app/dashboard/sak/[id]/page.tsx'),'utf8');
assert.match(page,/loadPublishedSimilarIssueLinks\(relatedEvidence, publishedContent.similarIssueIds\)/);
assert.match(page,/loadPartyPromisesForSak\(relatedEvidence\)/);
assert.match(page,/!isDedicatedResearchSak\s*\? await loadOfficialRelatedEvidence/);
console.log('official-related-evidence.test.ts: ok');
