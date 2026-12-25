import { APP_TIME_ZONE } from '@/lib/format/date';
import { dayKey } from '@/lib/kalender-events';
import type { EditorialCalendarItem } from '@/lib/admin/redaksjonell-kalender/types';

export type OsloWeekDay = {
  dayKey: string;
  weekdayIndex: number;
  label: string;
  isoDate: string;
};

export type EditorialCalendarDayBucket = {
  day: OsloWeekDay;
  items: EditorialCalendarItem[];
};

function osloParts(date: Date): { year: number; month: number; day: number; weekday: number } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
  }).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number.parseInt(parts.find((p) => p.type === type)?.value ?? '0', 10);
  const weekdayLabel = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const weekdayMap: Record<string, number> = {
    Mon: 0,
    Tue: 1,
    Wed: 2,
    Thu: 3,
    Fri: 4,
    Sat: 5,
    Sun: 6,
  };
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    weekday: weekdayMap[weekdayLabel] ?? 0,
  };
}

export function startOfIsoWeekOslo(anchor: Date): Date {
  const { year, month, day, weekday } = osloParts(anchor);
  const utcNoon = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  utcNoon.setUTCDate(utcNoon.getUTCDate() - weekday);
  return utcNoon;
}

export function addOsloCalendarDays(anchor: Date, days: number): Date {
  const next = new Date(anchor.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

const WEEKDAY_LABELS_NB = ['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn'] as const;

export function buildOsloWeekDays(weekStartMonday: Date): OsloWeekDay[] {
  const days: OsloWeekDay[] = [];
  for (let i = 0; i < 7; i += 1) {
    const date = addOsloCalendarDays(weekStartMonday, i);
    const key = dayKey(date);
    const { year, month, day } = osloParts(date);
    const label = `${WEEKDAY_LABELS_NB[i]} ${day}.${month}.`;
    days.push({
      dayKey: key,
      weekdayIndex: i,
      label,
      isoDate: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    });
  }
  return days;
}

export function formatOsloWeekRangeLabel(weekStartMonday: Date): string {
  const end = addOsloCalendarDays(weekStartMonday, 6);
  const startParts = osloParts(weekStartMonday);
  const endParts = osloParts(end);
  if (startParts.month === endParts.month) {
    return `${startParts.day}.–${endParts.day}. ${WEEKDAY_LABELS_NB[0].toLowerCase()}–søn`;
  }
  return `${startParts.day}.${startParts.month}.–${endParts.day}.${endParts.month}.`;
}