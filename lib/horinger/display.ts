import { formatTime, osloCalendarDayNumber } from '@/lib/format/date';
import {
  formatDateNb,
  formatInnspillFristFromDays,
  getHoringApplicationDeadline,
  getHoringInnspillDeadline,
  getHoringStatusKind,
  getHoringStartDate,
  getHoringSkriftligInnspillUrl,
  getStortingetHoringPageUrl,
  parseStortingetDate,
  type StortingetHoring,
  type StortingetHoringTidspunkt,
} from '@/lib/stortinget-horinger';

/** A source-written deadline can be repeated as a scheduling record with
 * the literal location "skriftlig". Only suppress an exact duplicate with
 * explicit timestamps; never treat an oral/other location as redundant.
 */
export function isDuplicateWrittenDeadlineSession(
  hearing:StortingetHoring, session:StortingetHoringTidspunkt,
): boolean {
  if (hearing.skriftlig !== true || session.sted?.trim().toLocaleLowerCase('nb-NO') !== 'skriftlig') return false;
  const primary=parseStortingetDate(hearing.innspillsfrist);
  const rawDeadline=primary ? hearing.innspillsfrist : hearing.anmodningsfrist_dato_tid;
  const explicit=(raw?:string)=>Boolean(raw && (/T\d{2}:\d{2}/.test(raw) || /\/Date\(-?\d+[+-]\d{4}\)\//.test(raw)));
  const deadline=getHoringInnspillDeadline(hearing);
  const instant=parseStortingetDate(session.tidspunkt);
  return Boolean(deadline && instant && explicit(rawDeadline) && explicit(session.tidspunkt) && deadline.getTime() === instant.getTime());
}

/** Presentation only: preserve the existing hearing eligibility/status rules.
 * A missing deadline may still permit local comments, but never implies that
 * official submissions are open. Future dates on cancelled/planned hearings
 * must not get a countdown or official submission action.
 */
export function getHearingDisplay(hearing: StortingetHoring, now = new Date()) {
  const kind = getHoringStatusKind(hearing, now);
  const deadline = getHoringInnspillDeadline(hearing);
  // Only show a clock time when the source explicitly supplies a timestamp,
  // including its dedicated date-time field. Date-only values remain date-only.
  const primaryDeadline = parseStortingetDate(hearing.innspillsfrist);
  const rawDeadline = primaryDeadline ? hearing.innspillsfrist : hearing.anmodningsfrist_dato_tid;
  const hasExplicitTime = Boolean(rawDeadline && (/T\d{2}:\d{2}/.test(rawDeadline) ||
    /\/Date\(-?\d+[+-]\d{4}\)\//.test(rawDeadline) ||
    (!primaryDeadline && /\/Date\(/.test(rawDeadline))));
  const deadlineTime = deadline && hasExplicitTime
    ? formatTime(deadline, { hour:'2-digit', minute:'2-digit' }) : null;
  const canSubmitOfficially = kind === 'open' && deadline !== null;
  const statusLabel =
    kind === 'open' ? (deadline ? 'Åpen for innspill' : 'Aktiv · frist ikke oppgitt')
    : kind === 'planned' ? 'Planlagt'
    : kind === 'cancelled' ? 'Avlyst'
    : hearing.horing_status === 'Avholdt' ? 'Avholdt' : deadline ? 'Frist utløpt' : 'Ikke åpen';
  const relativeDeadline = canSubmitOfficially && deadline
    ? formatInnspillFristFromDays(osloCalendarDayNumber(deadline) - osloCalendarDayNumber(now))
    : null;
  let start = getHoringStartDate(hearing);
  const applicationDeadline = getHoringApplicationDeadline(hearing);
  const rawSessions = hearing.horingstidspunkt_liste ?? [];
  const hasWrittenDuplicate = rawSessions.some(session=>isDuplicateWrittenDeadlineSession(hearing,session));
  const sessions = rawSessions
    .filter(session=>!isDuplicateWrittenDeadlineSession(hearing,session))
    .map((session) => ({ ...session, date: parseStortingetDate(session.tidspunkt) }))
    .filter((session) => session.date !== null || Boolean(session.sted?.trim()))
    .sort((a, b) => (a.date?.getTime() ?? Infinity) - (b.date?.getTime() ?? Infinity));
  if (hasWrittenDuplicate && start && deadline && start.getTime() === deadline.getTime()) {
    const distinctStart=parseStortingetDate(hearing.start_dato);
    start=sessions.find(session=>session.date !== null)?.date ??
      (distinctStart && distinctStart.getTime() !== deadline.getTime() ? distinctStart : null);
  }
  return {
    kind,
    statusLabel,
    relativeDeadline,
    deadlineDate: deadline ? formatDateNb(deadline) : null,
    deadlineTime,
    startDate: start ? formatDateNb(start) : null,
    applicationDeadlineDate: applicationDeadline ? formatDateNb(applicationDeadline) : null,
    sessions,
    officialPageUrl: getStortingetHoringPageUrl(String(hearing.id)),
    officialSubmissionUrl: canSubmitOfficially ? getHoringSkriftligInnspillUrl(hearing) : null,
    localCommentsAllowed: kind === 'open',
  };
}

/** Keep the primary case even when its title is the hearing's own heading.
 * Unique IDs and actual source references, never title similarity alone.
 */
export function hearingRelatedCases(hearing: StortingetHoring) {
  const seen = new Set<string>();
  return (hearing.horing_sak_info_liste ?? []).flatMap((sak) => {
    const title = sak.sak_tittel?.trim() || sak.sak_korttittel?.trim() ||
      (sak.sak_id ? `Sak ${sak.sak_id}` : '');
    if (!title || (!sak.sak_id && !sak.sak_publikasjon?.trim())) return [];
    const key = sak.sak_id ? `sak:${sak.sak_id}` : `publikasjon:${sak.sak_publikasjon?.trim()}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ ...sak, title, key }];
  });
}
