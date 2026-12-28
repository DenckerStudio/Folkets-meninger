import { fetchBloggCalendarItems } from '@/lib/admin/redaksjonell-kalender/fetch-blog';
import { fetchLocalPublishingCalendarItems } from '@/lib/admin/redaksjonell-kalender/fetch-local-drafts';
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
  const [blogg, nyhetsbrevListmonk, somePostiz, localPublishing] = await Promise.all([
    fetchBloggCalendarItems(window, now),
    fetchListmonkCalendarItems(window, now),
    fetchPostizCalendarItems(window),
    fetchLocalPublishingCalendarItems(window, now),
  ]);

  const localScheduled = localPublishing.ok ? localPublishing.data.scheduled : [];
  const unscheduledItems = localPublishing.ok ? localPublishing.data.unscheduled : [];

  const items = mergeUniqueCalendarItems([
    ...(blogg.ok ? blogg.data : []),
    ...(nyhetsbrevListmonk.ok ? nyhetsbrevListmonk.data : []),
    ...localScheduled.filter((row) => row.channel === 'nyhetsbrev'),
    ...(somePostiz.ok ? somePostiz.data : []),
    ...localScheduled.filter((row) => row.channel === 'some'),
  ]);

  const localNyhetsbrev = localScheduled.filter((row) => row.channel === 'nyhetsbrev');
  const localSome = localScheduled.filter((row) => row.channel === 'some');

  return {
    items,
    unscheduledItems: mergeUniqueCalendarItems(unscheduledItems),
    channels: {
      blogg: channelMetaFromFetch(blogg),
      nyhetsbrev: channelMetaFromFetch(
        nyhetsbrevListmonk.ok || localNyhetsbrev.length > 0
          ? {
              ok: true,
              data: [...(nyhetsbrevListmonk.ok ? nyhetsbrevListmonk.data : []), ...localNyhetsbrev],
            }
          : nyhetsbrevListmonk,
      ),
      some: channelMetaFromFetch(
        somePostiz.ok || localSome.length > 0
          ? {
              ok: true,
              data: [...(somePostiz.ok ? somePostiz.data : []), ...localSome],
            }
          : somePostiz,
      ),
    },
    fetchedAt: now.toISOString(),
  };
}