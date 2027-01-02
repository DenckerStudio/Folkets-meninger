import assert from 'node:assert/strict';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildEmptyWeeklyOverview } from '@/lib/weekly-overview';
import { WeeklyOverviewSections, WeeklyOverviewLoadError } from './weekly-overview-sections';

Object.assign(globalThis, { React });
const render = (overview: Parameters<typeof WeeklyOverviewSections>[0]['overview']) => renderToStaticMarkup(createElement(WeeklyOverviewSections, { overview }));
const fallback = buildEmptyWeeklyOverview(new Date('2027-01-02T12:00:00Z'));
const status = { votingSoon:true, votedRecently:true, openHearings:true, newSummaries:true, skriftligeSporsmal:true };
const empty = render({ ...fallback, sourceAvailability: status });
assert.match(empty, /Ingen oppføringer funnet i utvalget/);
assert.match(empty, /Ingen oppføringer å vise akkurat nå/);
assert.doesNotMatch(empty, /Ikke tilgjengelig:|0 vist/);
const partial = render({
  ...fallback,
  sourceAvailability: { ...status, openHearings: false, skriftligeSporsmal: false },
  votingSoon: [{ issueId:'fixture', title:'Syntetisk kommende sak', href:'/dashboard/sak/fixture', daysLeftLabel:'2 dager', votingClosesAt:null }],
  openHearings: [{ hearingId:'stale', title:'Ikke vis uverifisert høring', href:'/dashboard/horinger/stale', fristLabel:null, deadlineIso:null }],
  skriftligeSporsmal: { count:9, href:'/dashboard/sporsmal', label:'9 nye skriftlige spørsmål' },
});
assert.match(partial, /Ikke tilgjengelig:<\/strong> Åpne høringer med frist snart, Skriftlige spørsmål/);
assert.match(partial, /Syntetisk kommende sak/);
assert.match(partial, /href="\/dashboard\/sak\/fixture"/);
assert.match(partial, /1 vist/);
assert.match(partial, /ikke en fullstendig opptelling/);
assert.doesNotMatch(partial, /Ikke vis uverifisert høring|9 nye skriftlige spørsmål|0 vist/);
const questions = render({ ...fallback, sourceAvailability: status, skriftligeSporsmal:{ count:2, href:'/dashboard/sporsmal', label:'2 nye skriftlige spørsmål' } });
assert.match(questions, /Registrert i hentet sesjonsliste/);
assert.match(questions, /2 nye skriftlige spørsmål/);
assert.match(questions, /href="\/dashboard\/sporsmal"/);

const allLoaded = {
  ...fallback,
  sourceAvailability: status,
  votingSoon: [{ issueId:'fixture', title:'Syntetisk kommende sak', href:'/dashboard/sak/fixture', daysLeftLabel:'2 dager', votingClosesAt:null }],
  votedRecently: [{ issueId:'voted', title:'Syntetisk ferdigbehandlet', href:'/dashboard/sak/voted', daysLeftLabel:null, votingClosesAt:null, votedAtLabel:'Votert' }],
  openHearings: [{ hearingId:'hearing', title:'Syntetisk høring', href:'/dashboard/horinger/hearing', fristLabel:'Frist', deadlineIso:null }],
  newSummaries: [{ issueId:'summary', title:'Syntetisk sammendrag', href:'/dashboard/sak/summary', updatedAt:'2027-01-01T00:00:00Z' }],
  skriftligeSporsmal: { sessionId:'2025-2026', count:3, href:'/dashboard/sporsmal', label:'3 nye skriftlige spørsmål' },
};
const unavailableCases = [
  ['votingSoon','Saker nær votering','Syntetisk kommende sak'],
  ['votedRecently','Nylig votert','Syntetisk ferdigbehandlet'],
  ['openHearings','Åpne høringer med frist snart','Syntetisk høring'],
  ['newSummaries','Oppdaterte sammendrag','Syntetisk sammendrag'],
  ['skriftligeSporsmal','Skriftlige spørsmål (sesjon 2025-2026)','3 nye skriftlige spørsmål'],
] as const;
for (const [key,label,stale] of unavailableCases) {
  const html = render({ ...allLoaded, sourceAvailability:{ ...status, [key]:false } });
  assert.ok(html.includes(`Ikke tilgjengelig:</strong> ${label}.`), key);
  assert.ok(!html.includes(stale), key);
}
assert.match(render(allLoaded), /Registrert i hentet sesjonsliste \(2025-2026\)/);

assert.match(renderToStaticMarkup(createElement(WeeklyOverviewLoadError)), /role="alert"/);
console.log('weekly-overview-sections.test.tsx: ok');
