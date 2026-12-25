import { fetchPostizCalendarItems } from '@/lib/admin/redaksjonell-kalender/fetch-postiz';
import { isInstantInOsloCalendarDay, osloCalendarDayBoundsUtc } from '@/lib/format/oslo-datetime';
import type { EditorialCalendarItem } from '@/lib/admin/redaksjonell-kalender/types';

export function countPostizCalendarItemsForOsloDay(
  items: EditorialCalendarItem[],
  anchor: Date,
): number {
  return items.filter((item) => {
    if (item.channel !== 'some') return false;
    if (item.status !== 'publisert' && item.status !== 'planlagt') return false;
    return isInstantInOsloCalendarDay(item.calendarAt, anchor);
  }).length;
}

export async function countPostizPublishedOrScheduledTodayOslo(
  now: Date = new Date(),
): Promise<{ count: number; configured: boolean }> {
  const { start, end } = osloCalendarDayBoundsUtc(now);
  const result = await fetchPostizCalendarItems({ from: start, to: end });
  if (!result.ok) {
    return { count: 0, configured: result.reason !== 'not_configured' };
  }
  return {
    count: countPostizCalendarItemsForOsloDay(result.data, now),
    configured: true,
  };
}