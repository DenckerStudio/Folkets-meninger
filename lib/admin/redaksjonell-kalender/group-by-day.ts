import { dayKey } from '@/lib/kalender-events';
import {
  addOsloCalendarDays,
  buildOsloWeekDays,
  startOfIsoWeekOslo,
  type EditorialCalendarDayBucket,
} from '@/lib/admin/redaksjonell-kalender/oslo-week';
import type { EditorialCalendarItem } from '@/lib/admin/redaksjonell-kalender/types';

export function groupEditorialItemsByOsloDay(
  items: EditorialCalendarItem[],
): Map<string, EditorialCalendarItem[]> {
  const map = new Map<string, EditorialCalendarItem[]>();
  for (const item of items) {
    const key = dayKey(new Date(item.calendarAt));
    const list = map.get(key) ?? [];
    list.push(item);
    map.set(key, list);
  }
  for (const [key, list] of map) {
    list.sort((a, b) => Date.parse(a.calendarAt) - Date.parse(b.calendarAt));
    map.set(key, list);
  }
  return map;
}

export function bucketEditorialItemsByOsloWeek(
  items: EditorialCalendarItem[],
  weekStartMonday: Date,
): EditorialCalendarDayBucket[] {
  const days = buildOsloWeekDays(weekStartMonday);
  const keyToIndex = new Map(days.map((day, index) => [day.dayKey, index]));
  const buckets: EditorialCalendarItem[][] = days.map(() => []);

  for (const item of items) {
    const key = dayKey(new Date(item.calendarAt));
    const index = keyToIndex.get(key);
    if (index === undefined) continue;
    buckets[index].push(item);
  }

  return days.map((day, index) => ({
    day,
    items: buckets[index].sort((a, b) => Date.parse(a.calendarAt) - Date.parse(b.calendarAt)),
  }));
}

export function weekStartFromOffset(anchor: Date, weekOffset: number): Date {
  const monday = startOfIsoWeekOslo(anchor);
  return addOsloCalendarDays(monday, weekOffset * 7);
}