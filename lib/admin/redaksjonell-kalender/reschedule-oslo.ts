import { utcIsoToOsloLocalInput, osloLocalDateTimeToUtcDate } from '@/lib/format/oslo-datetime';

/** Behold Oslo-klokkeslett fra `previousCalendarAtIso`, flytt til ny `dayKey` (YYYY-MM-DD). */
export function osloReschedulePreservingTime(
  dayKey: string,
  previousCalendarAtIso: string | null | undefined,
  fallbackHour = 8,
): { ok: true; iso: string } | { ok: false; error: string } {
  const trimmedDay = dayKey.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDay)) {
    return { ok: false, error: 'Ugyldig dato.' };
  }

  let hour = fallbackHour;
  let minute = 0;
  if (previousCalendarAtIso) {
    const local = utcIsoToOsloLocalInput(previousCalendarAtIso);
    const timePart = local.split('T')[1];
    if (timePart && /^\d{2}:\d{2}$/.test(timePart)) {
      hour = Number(timePart.slice(0, 2));
      minute = Number(timePart.slice(3, 5));
    }
  }

  const localWire = `${trimmedDay}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  const utc = osloLocalDateTimeToUtcDate(localWire);
  if (!utc) {
    return { ok: false, error: 'Kunne ikke regne om planlagt tidspunkt (Oslo).' };
  }
  return { ok: true, iso: utc.toISOString() };
}