import { APP_TIME_ZONE } from '@/lib/format/date';

/** datetime-local wire `YYYY-MM-DDTHH:mm` interpreted as wall time in Europe/Oslo → UTC Date. */
export function osloLocalDateTimeToUtcDate(local: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  if (
    !Number.isFinite(year) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59
  ) {
    return null;
  }

  let guess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  for (let attempt = 0; attempt < 5; attempt++) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: APP_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(guess);
    const read = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((part) => part.type === type)?.value ?? Number.NaN);
    const y = read('year');
    const mo = read('month');
    const d = read('day');
    const h = read('hour');
    const mi = read('minute');
    const diffMinutes =
      (year - y) * 525_600 +
      (month - mo) * 43_200 +
      (day - d) * 1_440 +
      (hour - h) * 60 +
      (minute - mi);
    if (diffMinutes === 0) return guess;
    guess = new Date(guess.getTime() + diffMinutes * 60_000);
  }
  return guess;
}

export function utcIsoToOsloLocalInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${read('year')}-${read('month')}-${read('day')}T${read('hour')}:${read('minute')}`;
}

function osloDatePartFromInstant(instant: Date): string {
  return utcIsoToOsloLocalInput(instant.toISOString()).split('T')[0] ?? '';
}

function addOsloCalendarDaysFromDatePart(datePart: string, days: number): string {
  const noon = osloLocalDateTimeToUtcDate(`${datePart}T12:00`);
  if (!noon) return datePart;
  const shifted = new Date(noon.getTime() + days * 86_400_000);
  return osloDatePartFromInstant(shifted);
}

/** Forhåndsutfylt planlegging i admin: dagtid i Europe/Oslo, ikke midnatt. */
export function defaultOsloPublishScheduleLocalInput(now: Date = new Date()): string {
  const localNow = utcIsoToOsloLocalInput(now.toISOString());
  const [datePart, timePart] = localNow.split('T');
  if (!datePart || !timePart) {
    return utcIsoToOsloLocalInput(defaultNextOsloMorningUtc(now, 10, 0).toISOString());
  }
  const hour = Number(timePart.slice(0, 2));
  const morning = 10;
  const evening = 18;
  if (hour < morning) {
    return `${datePart}T${String(morning).padStart(2, '0')}:00`;
  }
  if (hour < evening) {
    const slotHour = Math.min(hour + 2, evening);
    return `${datePart}T${String(slotHour).padStart(2, '0')}:00`;
  }
  const tomorrow = addOsloCalendarDaysFromDatePart(datePart, 1);
  return `${tomorrow}T${String(morning).padStart(2, '0')}:00`;
}

/** Neste kalenderdag kl. 08:00 i Europe/Oslo (standard planlegging). */
export function defaultNextOsloMorningUtc(
  now: Date = new Date(),
  hour = 8,
  minute = 0,
): Date {
  const todayPart = osloDatePartFromInstant(now);
  const nextPart = addOsloCalendarDaysFromDatePart(todayPart, 1);
  const local = `${nextPart}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  const utc = osloLocalDateTimeToUtcDate(local);
  return utc ?? new Date(now.getTime() + 86_400_000);
}

/** UTC-grenser for ett kalenderdøgn i Europe/Oslo som inneholder `anchor`. */
export function osloCalendarDayBoundsUtc(anchor: Date): { start: Date; end: Date } {
  const datePart = osloDatePartFromInstant(anchor);
  const start = osloLocalDateTimeToUtcDate(`${datePart}T00:00`);
  const nextPart = addOsloCalendarDaysFromDatePart(datePart, 1);
  const end = osloLocalDateTimeToUtcDate(`${nextPart}T00:00`);
  if (!start || !end) {
    return { start: anchor, end: new Date(anchor.getTime() + 86_400_000) };
  }
  return { start, end };
}

export function isInstantInOsloCalendarDay(
  instant: Date | string,
  anchor: Date,
): boolean {
  const ms = instant instanceof Date ? instant.getTime() : Date.parse(instant);
  if (Number.isNaN(ms)) return false;
  const { start, end } = osloCalendarDayBoundsUtc(anchor);
  return ms >= start.getTime() && ms < end.getTime();
}