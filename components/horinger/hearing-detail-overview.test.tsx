import assert from 'node:assert/strict';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HearingDetailOverview } from './hearing-detail-overview';
import { routes } from '@/lib/routes';
import { getHearingDisplay, hearingRelatedCases } from '@/lib/horinger/display';
import { getHoringSkriftligInnspillUrl, getStortingetHoringPageUrl, type StortingetHoring } from '@/lib/stortinget-horinger';

// The repository's component files use automatic JSX at build time; the
// standalone tsx test runner also supports classic JSX through this test shim.
Object.assign(globalThis, { React });

const now = new Date('2027-01-01T12:00:00Z');
const hearing: StortingetHoring = {
  id: '99900001',
  horing_status: 'Aktiv',
  innspillsfrist: '2027-01-02T18:00:00Z',
  skriftlig: true,
  komite: { navn: 'Eksempelkomiteen' },
  horing_sak_info_liste: [
    { sak_id: 200614, sak_tittel: 'Fiktiv sak', sak_korttittel: 'Fiktiv tittel' },
    { sak_id: 200614, sak_tittel: 'Duplikat av samme sak' },
    { sak_id: 200615, sak_tittel: 'Fiktiv sak' },
    { sak_tittel: 'Ikke lenket' },
  ],
};
const markup = (h: StortingetHoring) => renderToStaticMarkup(createElement(HearingDetailOverview, { hearing:h, now }));
const open = getHearingDisplay(hearing, now);
assert.equal(open.relativeDeadline, 'Frist i morgen');
assert.equal(open.deadlineDate, '2. januar 2027');
assert.equal(open.deadlineTime,'19:00');
assert.equal(getHearingDisplay({...hearing,innspillsfrist:'2027-01-02'},now).deadlineTime,null);
assert.equal(open.officialPageUrl, getStortingetHoringPageUrl(hearing.id));
assert.equal(open.officialSubmissionUrl, getHoringSkriftligInnspillUrl(hearing));
assert.equal(open.localCommentsAllowed,true);
assert.deepEqual(hearingRelatedCases(hearing).map(sak=>sak.sak_id), [200614,200615]);
const html = markup(hearing);
assert.match(html,/Åpen for innspill/);
assert.match(html,/Frist i morgen/);
assert.equal((html.match(/2\. januar 2027/g) ?? []).length,1);
assert.ok(html.includes(getHoringSkriftligInnspillUrl(hearing)));
assert.ok(html.includes(getStortingetHoringPageUrl(hearing.id)));
assert.match(html,/href="#innspill-fm"/);
assert.match(html,/offentlig synlige med navn/);
assert.match(html,/<strong>ikke<\/strong> til Stortinget/);
assert.match(html,/min-h-11/);

const unknown = {...hearing, innspillsfrist: undefined};
assert.equal(getHearingDisplay(unknown,now).officialSubmissionUrl,null);
assert.equal(getHearingDisplay(unknown,now).localCommentsAllowed,true);
assert.match(markup(unknown),/Aktiv · frist ikke oppgitt/);
assert.doesNotMatch(markup(unknown),/Send innspill til Stortinget|Frist i morgen/);
assert.match(markup(unknown),/href="#innspill-fm"/);

for (const status of ['Avholdt','Planlagt','Avlyst']) {
  const item = {...hearing,horing_status:status};
  const display = getHearingDisplay(item,now);
  assert.equal(display.officialSubmissionUrl,null);
  assert.equal(display.relativeDeadline,null);
  assert.equal(display.localCommentsAllowed,false);
  assert.match(markup(item),/Oppgitt frist: 2\. januar 2027/);
  assert.doesNotMatch(markup(item),/Send innspill til Stortinget|Frist i morgen|href="#innspill-fm"/);
}
const expiredSameDay = {...hearing,innspillsfrist:'2027-01-01T10:00:00Z'};
assert.equal(getHearingDisplay(expiredSameDay,now).kind,'held');
assert.equal(getHearingDisplay(expiredSameDay,now).relativeDeadline,null);
assert.doesNotMatch(markup(expiredSameDay),/Frist i dag|Send innspill til Stortinget/);

const planned = {...unknown,horing_status:'Planlagt',start_dato:'2027-01-08T13:00:00Z',skriftlig:false};
assert.match(markup(planned),/Høringsdato: 8\. januar 2027/);
assert.doesNotMatch(markup(planned),/Søknadsfrist \(muntlig\)/);

const sessions = {...planned, horingstidspunkt_liste:[
  { tidspunkt:'2027-01-09T08:00:00Z',sted:'Andre møte' },
  { tidspunkt:'2027-01-08T08:00:00Z',sted:'Første møte' },
  { tidspunkt:'01.01.0001' },
]};
assert.deepEqual(getHearingDisplay(sessions,now).sessions.map(s=>s.sted), ['Første møte','Andre møte']);
assert.ok(markup(sessions).indexOf('Første møte') < markup(sessions).indexOf('Andre møte'));
assert.doesNotMatch(markup(sessions),/Ukjent tidspunkt|01.01.0001/);
// Public source snapshot observed 2027-01-01 in Stortinget's hearing export.
const kystruten: StortingetHoring = {
  id:'10006048', horing_status:'Aktiv', skriftlig:true,
  innspillsfrist:'/Date(1799189940000+0100)/',
  start_dato:'/Date(1799189940000+0100)/',
  horingstidspunkt_liste:[{sted:'skriftlig',tidspunkt:'/Date(1799189940000+0100)/'}],
  anmodningsfrist_dato_tid:'/Date(-62135596800000)/',
  horing_sak_info_liste:[{
    sak_id:200561,
    sak_tittel:'Representantforslag om å sikre fremtiden til Kystruten',
    sak_henvisning:'Dokument 8:64 S (2026–2027)',
    sak_publikasjon:'//www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Representantforslag/2026-2027/dok8-202627-064s/',
  }],
};
const kystrutenDisplay = getHearingDisplay(kystruten,now);
assert.equal(kystrutenDisplay.deadlineDate,'5. januar 2027');
assert.equal(kystrutenDisplay.deadlineTime,'23:59');
assert.equal(kystrutenDisplay.relativeDeadline,'Frist om 4 dager');
assert.deepEqual(hearingRelatedCases(kystruten).map(s=>s.sak_id),[200561]);
assert.deepEqual(hearingRelatedCases(kystruten).map(s=>routes.sak(String(s.sak_id))),['/dashboard/sak/200561']);
assert.ok(markup(kystruten).includes('https://www.stortinget.no/no/Hva-skjer-pa-Stortinget/Horing/skriv-skriftlig-innspill/?h=10006048'));
assert.ok(markup(kystruten).includes('https://www.stortinget.no/no/Hva-skjer-pa-Stortinget/Horing/horing/?h=10006048'));
assert.match(markup(kystruten),/Innspillsfrist: 5\. januar 2027 · kl\. 23:59/);
// These three current official records repeat the exact submitted deadline
// as a written-only "skriftlig" scheduling record; show the deadline once.
for (const fixture of [kystruten,
  {...kystruten,id:'10006049',horing_sak_info_liste:[{sak_id:200562,sak_tittel:'Representantforslag om å gjenreise tilliten til jernbanen'}]},
  {...kystruten,id:'10006056',horing_sak_info_liste:[{sak_id:200577,sak_tittel:'Representantforslag om å oppheve aldersgrense for kjøreseddel'}]},
]) {
  const result=getHearingDisplay(fixture,now);
  assert.equal(result.deadlineTime,'23:59');
  assert.equal(result.sessions.length,0);
  assert.equal(result.startDate,null);
  const rendered=markup(fixture);
  assert.equal((rendered.match(/5\. januar 2027 · kl\. 23:59/g) ?? []).length,1);
  assert.doesNotMatch(rendered,/Høringstidspunkter|Høringsdato/);
  assert.ok(rendered.includes(getHoringSkriftligInnspillUrl(fixture)));
}
const oral={...kystruten,skriftlig:false,horingstidspunkt_liste:[{sted:'Høringssal 1',tidspunkt:kystruten.innspillsfrist}]};
assert.equal(getHearingDisplay(oral,now).sessions.length,1);
assert.match(markup(oral),/Høringstidspunkter/);
assert.match(markup(oral),/Høringssal 1/);
const conflictingOral={...kystruten,skriftlig:false};
assert.equal(getHearingDisplay(conflictingOral,now).sessions.length,1);
const otherWritten={...kystruten,horingstidspunkt_liste:[{sted:'skriftlig',tidspunkt:'2027-01-04T12:00:00Z'}]};
assert.equal(getHearingDisplay(otherWritten,now).sessions.length,1);
const sameDateOnly={...kystruten,innspillsfrist:'2027-01-05',horingstidspunkt_liste:[{sted:'skriftlig',tidspunkt:'2027-01-05'}]};
assert.equal(getHearingDisplay(sameDateOnly,now).sessions.length,1);
const mixed={...kystruten,horingstidspunkt_liste:[...(kystruten.horingstidspunkt_liste ?? []),{sted:'Høringssal 2',tidspunkt:'2027-01-06T12:00:00Z'}]};
assert.deepEqual(getHearingDisplay(mixed,now).sessions.map(x=>x.sted),['Høringssal 2']);
assert.match(markup(mixed),/Høringssal 2/);
const distinctStart={...kystruten,start_dato:'2027-01-06T12:00:00Z'};
assert.equal(getHearingDisplay(distinctStart,now).startDate,'6. januar 2027');
console.log('hearing-detail-overview.test.tsx: ok');
