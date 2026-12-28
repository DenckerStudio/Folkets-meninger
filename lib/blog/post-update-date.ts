import { isExactIsoDate } from '@/lib/admin/ord-vs-handling/text-guard';
import { osloCalendarDayNumber } from '@/lib/format/date';

export function parseIsoCalendarDateParts(iso: string): { y: number; m: number; d: number } | null {
  if (!isExactIsoDate(iso)) return null;
  const [y, m, d] = iso.split('-').map((part) => Number.parseInt(part, 10));
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (
    probe.getUTCFullYear() !== y ||
    probe.getUTCMonth() !== m - 1 ||
    probe.getUTCDate() !== d
  ) {
    return null;
  }
  return { y, m, d };
}

export function isoDateToUtcDay(iso: string): number | null {
  const parts = parseIsoCalendarDateParts(iso);
  if (!parts) return null;
  return Math.round(Date.UTC(parts.y, parts.m - 1, parts.d) / 86_400_000);
}

export function isUpdateDateInFutureOslo(updateDateIso: string, now = new Date()): boolean {
  const updateDay = isoDateToUtcDay(updateDateIso);
  if (updateDay == null) return true;
  return updateDay > osloCalendarDayNumber(now);
}

export function isUpdateDateBeforePostPublication(
  updateDateIso: string,
  postPublishedAt: string | null | undefined,
): boolean {
  if (!postPublishedAt?.trim()) return true;
  const updateDay = isoDateToUtcDay(updateDateIso);
  const pubDay = isoDateToUtcDay(postPublishedAt.trim().slice(0, 10));
  if (updateDay == null || pubDay == null) return true;
  return updateDay < pubDay;
}

export function isUpdateDateBeforeEventOccurrence(
  updateDateIso: string,
  eventOccurredAt: string | null | undefined,
): boolean {
  if (!eventOccurredAt?.trim()) return false;
  const updateDay = isoDateToUtcDay(updateDateIso);
  const eventDay = isoDateToUtcDay(eventOccurredAt.trim().slice(0, 10));
  if (updateDay == null || eventDay == null) return true;
  return updateDay < eventDay;
}