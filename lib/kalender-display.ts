import { isDuplicateWrittenDeadlineSession } from '@/lib/horinger/display';
import { parseStortingetDate, type StortingetHoring } from '@/lib/stortinget-horinger';
import { dayKey, dayKeyFromParts, osloParts, type KalenderEventDto } from '@/lib/kalender-events';

/** Calendar display only. Match the source's written marker and exact instant
 * against its existing input deadline event; never change canonical/ICS events.
 * If duplicate source rows disagree on whether it was written, retain the event.
 */
export function dedupeWrittenDeadlineEventsForDisplay(
  events:KalenderEventDto[], hearings:StortingetHoring[],
): KalenderEventDto[] {
  const sourceById=new Map<string,StortingetHoring[]>();
  for (const hearing of hearings) {
    const id=String(hearing.id);
    const rows=sourceById.get(id) ?? [];
    rows.push(hearing);
    sourceById.set(id,rows);
  }
  const inputDeadlines=new Set(events.filter(e=>e.kind === 'deadline' && e.deadlineLabel === 'Innspillsfrist')
    .map(e=>JSON.stringify([e.hearingId,Date.parse(e.start)])));
  return events.filter(event=>{
    if (event.kind !== 'session' || event.location?.trim().toLocaleLowerCase('nb-NO') !== 'skriftlig' ||
        !inputDeadlines.has(JSON.stringify([event.hearingId,Date.parse(event.start)]))) return true;
    const matches=(sourceById.get(event.hearingId) ?? []).flatMap(hearing=>
      (hearing.horingstidspunkt_liste ?? [])
        .filter(session=>session.sted?.trim().toLocaleLowerCase('nb-NO') === 'skriftlig' &&
          parseStortingetDate(session.tidspunkt)?.getTime() === Date.parse(event.start))
        .map(session=>isDuplicateWrittenDeadlineSession(hearing,session)));
    return matches.length === 0 || !matches.every(Boolean);
  });
}

/** The explicit written-input deadline from the hearing data is not a meeting,
 * application deadline, committee recommendation or already-closed hearing.
 * Don't manufacture opportunities from any of those other event types.
 */
export function upcomingOpenInnspillDeadlines(events: KalenderEventDto[], now: Date) {
  return events
    .filter(event => event.kind === 'deadline' && event.deadlineLabel === 'Innspillsfrist' &&
      event.statusKind === 'open' && Date.parse(event.start) > now.getTime())
    .sort((a,b) => Date.parse(a.start) - Date.parse(b.start) || a.hearingId.localeCompare(b.hearingId));
}

/** Presentation only, so the last cached active status cannot advertise an
 * input deadline that has already passed on the user's currently open page. */
export function calendarEventDisplayStatus(event: KalenderEventDto, now: Date) {
  if (event.statusKind === 'open') {
    if (event.kind === 'deadline' && event.deadlineLabel === 'Innspillsfrist') {
      return Date.parse(event.start) > now.getTime()
        ? { kind:'open' as const, label:'Åpen for innspill' }
        : { kind:'held' as const, label:'Frist utløpt' };
    }
    return { kind:'open' as const, label:'Aktiv' };
  }
  return {
    kind:event.statusKind,
    label:event.statusKind === 'planned' ? 'Planlagt' : event.statusKind === 'cancelled' ? 'Avlyst' : 'Avholdt / utløpt',
  };
}

/** If filters exclude public-input deadlines, show real upcoming active or
 * planned events under the more general agenda heading, not as input deadlines. */
export function upcomingCalendarEvents(events: KalenderEventDto[], now: Date) {
  return events.filter(event =>
    (event.statusKind === 'open' || event.statusKind === 'planned') &&
    Date.parse(event.start) > now.getTime()
  ).sort((a,b) => Date.parse(a.start) - Date.parse(b.start) || a.id.localeCompare(b.id));
}

/** Choose a real day with matching events while navigating to a different month.
 * Stay on today's date in the current month. A truly empty month remains empty.
 */
export function preferredCalendarDay(events: KalenderEventDto[], year: number, month: number, today: Date) {
  const current = osloParts(today);
  if (year === current.year && month === current.month) return dayKey(today);
  const keys = events
    .map(event => new Date(event.start))
    .filter(date => Number.isFinite(date.getTime()))
    .filter(date => {
      const parts = osloParts(date);
      return parts.year === year && parts.month === month;
    })
    .map(dayKey)
    .sort();
  return keys[0] ?? dayKeyFromParts(year, month, 1);
}
