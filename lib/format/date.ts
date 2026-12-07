/**
 * Norsk visningstid for brukerflate, e-post og server-rendret tekst.
 * Produksjon kjører UTC — alltid sett timeZone eksplisitt.
 */

export const APP_TIME_ZONE = 'Europe/Oslo';
export const APP_LOCALE = 'nb-NO';

const BASE_OPTIONS: Pick<Intl.DateTimeFormatOptions, 'timeZone'> = {
  timeZone: APP_TIME_ZONE,
};

function toDate(input: Date | string | number): Date | null {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

export function withAppTimeZone(
  options?: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormatOptions {
  return { ...options, timeZone: APP_TIME_ZONE };
}

export function createAppDateTimeFormat(
  options?: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(APP_LOCALE, withAppTimeZone(options));
}

export function formatDate(
  input: Date | string | number,
  options?: Intl.DateTimeFormatOptions,
): string {
  const date = toDate(input);
  if (!date) return '';
  return date.toLocaleDateString(APP_LOCALE, withAppTimeZone(options));
}

export function formatDateTime(
  input: Date | string | number,
  options?: Intl.DateTimeFormatOptions,
): string {
  const date = toDate(input);
  if (!date) return '';
  return date.toLocaleString(APP_LOCALE, withAppTimeZone(options));
}

export function formatTime(
  input: Date | string | number,
  options?: Intl.DateTimeFormatOptions,
): string {
  const date = toDate(input);
  if (!date) return '';
  return date.toLocaleTimeString(APP_LOCALE, withAppTimeZone(options));
}

/** Kalenderdagnummer (dager siden epoke) i Europe/Oslo — for «i dag» / fristdager. */
export function osloCalendarDayNumber(date: Date): number {
  const formatted = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  const [year, month, day] = formatted.split('-').map((part) => Number.parseInt(part, 10));
  return Math.round(Date.UTC(year, month - 1, day) / 86_400_000);
}

/** Heltall med kalenderdager i Oslo fra `from` til `to` (positiv = fremtid). */
export function osloCalendarDaysBetween(from: Date, to: Date): number {
  return osloCalendarDayNumber(to) - osloCalendarDayNumber(from);
}

/** Stabil nøkkel for gruppering per kalenderdag i Oslo (YYYY-M-D). */
export function osloCalendarDayKey(input: Date | string | number): string {
  const date = toDate(input);
  if (!date) return 'unknown';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  return `${read('year')}-${read('month')}-${read('day')}`;
}

/** Lang dato + klokkeslett, typisk avstemningsfrist. */
export const POLL_DEADLINE_DATETIME_OPTIONS: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
};

export function formatPollDeadline(closesAt: string | null | undefined): string | null {
  if (!closesAt) return null;
  const formatted = formatDateTime(closesAt, POLL_DEADLINE_DATETIME_OPTIONS);
  return formatted || null;
}

/** Lang dato uten klokkeslett (publisert, fristdato). */
export const LONG_DATE_OPTIONS: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
};

export function formatLongDate(input: Date | string | number): string {
  return formatDate(input, LONG_DATE_OPTIONS);
}

/** Medium dato + kort klokkeslett (admin, appens fremtid). */
export function formatMediumDateTime(input: Date | string | number): string {
  return formatDateTime(input, { dateStyle: 'medium', timeStyle: 'short' });
}