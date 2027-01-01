import assert from 'node:assert/strict';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import HoringerKalender from './horinger-kalender';
import { hearingToKalenderEvents, toKalenderEventDto, type KalenderEventDto } from '@/lib/kalender-events';
import { calendarEventDisplayStatus, dedupeWrittenDeadlineEventsForDisplay, preferredCalendarDay, upcomingCalendarEvents, upcomingOpenInnspillDeadlines } from '@/lib/kalender-display';
import type { StortingetHoring } from '@/lib/stortinget-horinger';

Object.assign(globalThis,{React});
const now = new Date('2027-01-01T12:00:00Z');
// Verified public Stortinget hearing snapshot, 1 January 2027.
const kystruten: StortingetHoring = {
  id:'10006048', horing_status:'Aktiv', skriftlig:true,
  innspillsfrist:'/Date(1799189940000+0100)/',
  start_dato:'/Date(1799189940000+0100)/',
  horingstidspunkt_liste:[{sted:'skriftlig',tidspunkt:'/Date(1799189940000+0100)/'}],
  horing_sak_info_liste:[{sak_id:200561,sak_tittel:'Representantforslag om å sikre fremtiden til Kystruten'}],
};
// The upstream helper's status is evaluated at real current time; pin this
// source snapshot's observed status for a deterministic UI fixture.
const exact: KalenderEventDto = {...toKalenderEventDto(hearingToKalenderEvents(kystruten).find(event=>event.kind==='deadline')!),statusKind:'open'};
const meeting: KalenderEventDto = {...exact,id:'meeting',hearingId:'90001',href:'/dashboard/horinger/90001',title:'Eksempel på høringstidspunkt',kind:'session',deadlineLabel:undefined,start:'2027-01-04T12:00:00Z'};
const application: KalenderEventDto = {...exact,id:'application',hearingId:'90002',href:'/dashboard/horinger/90002',title:'Eksempel på søknadsfrist',deadlineLabel:'Søknadsfrist',start:'2027-01-03T12:00:00Z'};
const cancelled: KalenderEventDto = {...exact,id:'cancelled',hearingId:'90003',href:'/dashboard/horinger/90003',title:'Avlyst eksempel',statusKind:'cancelled',start:'2027-01-02T12:00:00Z'};
const expired: KalenderEventDto = {...exact,id:'expired',hearingId:'90004',href:'/dashboard/horinger/90004',title:'Utløpt eksempel',start:'2027-01-01T10:00:00Z'};
const planned: KalenderEventDto = {...exact,id:'planned',hearingId:'90005',href:'/dashboard/horinger/90005',title:'Planlagt eksempel',statusKind:'planned',start:'2027-02-01T12:00:00Z'};
const missingLabel: KalenderEventDto = {...exact,id:'unknown',hearingId:'90006',href:'/dashboard/horinger/90006',title:'Ukjent type frist',deadlineLabel:undefined};
const distinctSameTime: KalenderEventDto = {...exact,id:'10006049-deadline-innspill',hearingId:'10006049',href:'/dashboard/horinger/10006049',title:'Representantforslag om å gjenreise tilliten til jernbanen'};
const fixtures=[exact,meeting,application,cancelled,expired,planned,missingLabel,distinctSameTime];
assert.equal(calendarEventDisplayStatus(expired,now).label,'Frist utløpt');
assert.equal(calendarEventDisplayStatus(exact,now).label,'Åpen for innspill');
assert.equal(calendarEventDisplayStatus(meeting,now).label,'Aktiv');
assert.deepEqual(upcomingOpenInnspillDeadlines(fixtures,now).map(event=>event.hearingId),['10006048','10006049']);
assert.deepEqual(upcomingCalendarEvents([meeting,application,cancelled,expired,planned],now).map(event=>event.id),['application','meeting','planned']);
assert.equal(preferredCalendarDay(fixtures,2027,0,now),'2027-01-01');
assert.equal(preferredCalendarDay(fixtures,2027,1+1,now),'2027-03-01');
assert.equal(preferredCalendarDay(fixtures,2027,1, new Date('2027-02-02T12:00:00Z')),'2027-02-02');
assert.equal(preferredCalendarDay(fixtures,2027,1,now),'2027-02-01');
const render=(events:KalenderEventDto[])=>renderToStaticMarkup(createElement(HoringerKalender,{
  events, nowIso:now.toISOString(), icsHttpsUrl:'https://example.test/api/horinger.ics',
  webcalUrl:'webcal://example.test/api/horinger.ics', stortingetIcsUrl:'https://www.stortinget.no/fixture.ics',
}));
const html=render(fixtures);
assert.match(html,/Neste innspillsfrister/);
assert.match(html,/Representantforslag om å sikre fremtiden til Kystruten/);
assert.match(html,/href="\/dashboard\/horinger\/10006048"/);
assert.match(html,/href="\/dashboard\/horinger\/10006049"/);
assert.match(html,/5\. januar 2027 · kl\. 23:59/);
assert.match(html,/Åpen for innspill/);
assert.doesNotMatch(html,/Eksempel på høringstidspunkt|Eksempel på søknadsfrist|Avlyst eksempel|Utløpt eksempel|Planlagt eksempel|Ukjent type frist/);
assert.doesNotMatch(html,/Ingen hendelser denne dagen/);
assert.match(html,/aria-label="mandag 1\. februar 2027, 1 hendelse"/);
assert.match(html,/aria-current="date"/);
assert.match(html,/href="webcal:\/\/example.test\/api\/horinger.ics"/);
assert.match(html,/href="https:\/\/example.test\/api\/horinger.ics"/);
assert.match(html,/href="https:\/\/www.stortinget.no\/fixture.ics"/);
assert.match(html,/min-h-11 min-w-11/);
const fallback=render([meeting,application,planned]);
assert.match(fallback,/Kommende hendelser/);
assert.doesNotMatch(fallback,/Neste innspillsfrister/);
assert.match(fallback,/Høringstidspunkt/);
assert.match(fallback,/Søknadsfrist/);
const empty=render([]);
assert.match(empty,/Ingen hendelser denne dagen/);
assert.doesNotMatch(empty,/Neste innspillsfrister|Kommende hendelser/);
const officialFixtures:StortingetHoring[]=[kystruten,
  {...kystruten,id:'10006049',horing_sak_info_liste:[{sak_id:200562,sak_tittel:'Representantforslag om å gjenreise tilliten til jernbanen'}]},
  {...kystruten,id:'10006056',horing_sak_info_liste:[{sak_id:200577,sak_tittel:'Representantforslag om å oppheve aldersgrense for kjøreseddel'}]},
];
const dto=(hearings:StortingetHoring[])=>hearings.flatMap(hearingToKalenderEvents).map(event=>({...toKalenderEventDto(event),statusKind:'open' as const}));
const allOfficial=dto(officialFixtures);
assert.equal(allOfficial.length,6); // Canonical/ICS conversion is unchanged.
const forDisplay=dedupeWrittenDeadlineEventsForDisplay(allOfficial,officialFixtures);
assert.equal(forDisplay.length,3);
assert.deepEqual(forDisplay.map(event=>event.hearingId),['10006048','10006049','10006056']);
assert.ok(forDisplay.every(event=>event.kind==='deadline'));
assert.match(render(forDisplay),/aria-label="tirsdag 5\. januar 2027, 3 hendelser"/);
assert.equal(allOfficial.length,6); // Display filtering never mutates source.
const oralFixture={...kystruten,id:'90091',skriftlig:false,horingstidspunkt_liste:[{sted:'Høringssal',tidspunkt:kystruten.innspillsfrist}]};
const separateFixture={...kystruten,id:'90092',horingstidspunkt_liste:[{sted:'skriftlig',tidspunkt:'2027-01-04T12:00:00Z'}]};
const ambiguousFixture={...kystruten,id:'90093',skriftlig:false};
const dateOnly={...kystruten,id:'90094',innspillsfrist:'2027-01-05',horingstidspunkt_liste:[{sted:'skriftlig',tidspunkt:'2027-01-05'}]};
for (const fixture of [oralFixture,separateFixture,ambiguousFixture,dateOnly]) {
  const events=dto([fixture]);
  assert.equal(dedupeWrittenDeadlineEventsForDisplay(events,[fixture]).length,events.length);
}
assert.equal(dedupeWrittenDeadlineEventsForDisplay(allOfficial,[]).length,6);
assert.equal(dedupeWrittenDeadlineEventsForDisplay(allOfficial,[...officialFixtures,{...kystruten,skriftlig:false}]).length,4);
assert.equal(dedupeWrittenDeadlineEventsForDisplay(allOfficial.filter(event=>event.kind==='session'),officialFixtures).length,3);
console.log('horinger-kalender.test.tsx: ok');
