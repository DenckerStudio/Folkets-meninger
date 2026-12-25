import { fetchBloggCalendarItems } from '@/lib/admin/redaksjonell-kalender/fetch-blog';
import { fetchListmonkCalendarItems } from '@/lib/admin/redaksjonell-kalender/fetch-listmonk';
import { fetchPostizCalendarItems } from '@/lib/admin/redaksjonell-kalender/fetch-postiz';
import { channelMetaFromFetch, mergeUniqueCalendarItems } from '@/lib/admin/redaksjonell-kalender/normalize';
import type { EditorialCalendarApiResponse } from '@/lib/admin/redaksjonell-kalender/types';

const DEFAULT_PAST_DAYS = 45;
const DEFAULT_FUTURE_DAYS = 120;
const MS_PER_DAY = 86_400_000;

export function parseCalendarWindow(
  searchParams: URLSearchParams,
  now = new Date(),
): { from: Date; to: Date } {
  const fromRaw = searchParams.get('from')?.trim();
  const toRaw = searchParams.get('to')?.trim();
  if (fromRaw && toRaw) {
    const from = new Date(fromRaw);
    const to = new Date(toRaw);
    if (!Number.isNaN(from.getTime()) && !Number.isNaN(to.getTime()) && from <= to) {
      return { from, to };
    }
  }
  return {
    from: new Date(now.getTime() - DEFAULT_PAST_DAYS * MS_PER_DAY),
    to: new Date(now.getTime() + DEFAULT_FUTURE_DAYS * MS_PER_DAY),
  };
}

export async function loadEditorialCalendar(
  window: { from: Date; to: Date },
  now = new Date(),
): Promise<EditorialCalendarApiResponse> {
  const [blogg, nyhetsbrev, some] = await Promise.all([
    fetchBloggCalendarItems(window, now),
    fetchListmonkCalendarItems(window, now),
    fetchPostizCalendarItems(window),
  ]);

  const items = mergeUniqueCalendarItems([
    ...(blogg.ok ? blogg.data : []),
    ...(nyhetsbrev.ok ? nyhetsbrev.data : []),
    ...(some.ok ? some.data : []),
  ]);

  return {
    items,
    channels: {
      blogg: channelMetaFromFetch(blogg),
      nyhetsbrev: channelMetaFromFetch(nyhetsbrev),
      some: channelMetaFromFetch(some),
    },
    fetchedAt: now.toISOString(),
  };
}