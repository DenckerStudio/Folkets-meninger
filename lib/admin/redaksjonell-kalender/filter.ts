import type {
  EditorialCalendarFilters,
  EditorialCalendarItem,
} from '@/lib/admin/redaksjonell-kalender/types';

function matchesQuery(item: EditorialCalendarItem, query: string): boolean {
  const q = query.trim().toLocaleLowerCase('nb');
  if (!q) return true;
  const hay = `${item.title} ${item.subtitle ?? ''}`.toLocaleLowerCase('nb');
  return hay.includes(q);
}

export function filterEditorialCalendarItems(
  items: EditorialCalendarItem[],
  filters: EditorialCalendarFilters,
): EditorialCalendarItem[] {
  return items.filter((item) => {
    if (filters.channels !== 'alle' && !filters.channels.includes(item.channel)) return false;
    if (filters.statuses !== 'alle' && !filters.statuses.includes(item.status)) return false;
    if (!matchesQuery(item, filters.query)) return false;
    return true;
  });
}

export function itemsInOsloMonth(
  items: EditorialCalendarItem[],
  year: number,
  monthIndex: number,
): EditorialCalendarItem[] {
  return items.filter((item) => {
    const date = new Date(item.calendarAt);
    if (Number.isNaN(date.getTime())) return false;
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Oslo',
      year: 'numeric',
      month: 'numeric',
    }).formatToParts(date);
    const read = (type: Intl.DateTimeFormatPartTypes) =>
      Number.parseInt(parts.find((p) => p.type === type)?.value ?? '0', 10);
    return read('year') === year && read('month') - 1 === monthIndex;
  });
}