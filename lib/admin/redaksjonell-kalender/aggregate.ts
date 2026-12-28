import { fetchBloggCalendarItems } from '@/lib/admin/redaksjonell-kalender/fetch-blog';
import {
  fetchLocalNewsletterCalendarItems,
  fetchLocalSomeCalendarItems,
} from '@/lib/admin/redaksjonell-kalender/fetch-local-drafts';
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
  const [blogg, nyhetsbrevListmonk, nyhetsbrevLocal, somePostiz, someLocal] = await Promise.all([
    fetchBloggCalendarItems(window, now),
    fetchListmonkCalendarItems(window, now),
    fetchLocalNewsletterCalendarItems(window, now),
    fetchPostizCalendarItems(window),
    fetchLocalSomeCalendarItems(window, now),
  ]);

  const items = mergeUniqueCalendarItems([
    ...(blogg.ok ? blogg.data : []),
    ...(nyhetsbrevListmonk.ok ? nyhetsbrevListmonk.data : []),
    ...(nyhetsbrevLocal.ok ? nyhetsbrevLocal.data : []),
    ...(somePostiz.ok ? somePostiz.data : []),
    ...(someLocal.ok ? someLocal.data : []),
  ]);

  return {
    items,
    channels: {
      blogg: channelMetaFromFetch(blogg),
      nyhetsbrev: channelMetaFromFetch(
        nyhetsbrevListmonk.ok || nyhetsbrevLocal.ok
          ? {
              ok: true,
              data: [
                ...(nyhetsbrevListmonk.ok ? nyhetsbrevListmonk.data : []),
                ...(nyhetsbrevLocal.ok ? nyhetsbrevLocal.data : []),
              ],
            }
          : nyhetsbrevListmonk,
      ),
      some: channelMetaFromFetch(
        somePostiz.ok || someLocal.ok
          ? {
              ok: true,
              data: [
                ...(somePostiz.ok ? somePostiz.data : []),
                ...(someLocal.ok ? someLocal.data : []),
              ],
            }
          : somePostiz,
      ),
    },
    fetchedAt: now.toISOString(),
  };
}