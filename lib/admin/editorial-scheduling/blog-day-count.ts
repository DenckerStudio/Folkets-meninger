import { fetchBloggCalendarItems } from '@/lib/admin/redaksjonell-kalender/fetch-blog';
import {
  isInstantInOsloCalendarDay,
  osloCalendarDayBoundsUtc,
} from '@/lib/format/oslo-datetime';
import type { EditorialCalendarItem } from '@/lib/admin/redaksjonell-kalender/types';

export function countBlogCalendarItemsForOsloDay(
  items: EditorialCalendarItem[],
  anchor: Date,
): number {
  return items.filter((item) => {
    if (item.channel !== 'blogg') return false;
    if (item.status !== 'publisert' && item.status !== 'planlagt') return false;
    return isInstantInOsloCalendarDay(item.calendarAt, anchor);
  }).length;
}

export async function countBlogPublishedOrScheduledTodayOslo(
  now: Date = new Date(),
): Promise<{ count: number; configured: boolean }> {
  const { start, end } = osloCalendarDayBoundsUtc(now);
  const result = await fetchBloggCalendarItems({ from: start, to: end }, now);
  if (!result.ok) {
    return { count: 0, configured: result.reason !== 'not_configured' };
  }
  return {
    count: countBlogCalendarItemsForOsloDay(result.data, now),
    configured: true,
  };
}