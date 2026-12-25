import {
  isPostizCalendarConfigured,
  resolvePostizApiBase,
  resolvePostizAuthHeader,
} from '@/lib/admin/redaksjonell-kalender/channel-env';
import { fetchJsonWithTimeout, type ChannelFetchResult } from '@/lib/admin/redaksjonell-kalender/http';
import {
  mapPostizPostToCalendarItem,
  mergeUniqueCalendarItems,
  type PostizPostRow,
} from '@/lib/admin/redaksjonell-kalender/normalize';
import type { EditorialCalendarItem } from '@/lib/admin/redaksjonell-kalender/types';

type PostizPostsResponse = {
  posts?: PostizPostRow[];
};

export async function fetchPostizCalendarItems(
  window: { from: Date; to: Date },
): Promise<ChannelFetchResult<EditorialCalendarItem[]>> {
  if (!isPostizCalendarConfigured()) {
    return { ok: false, reason: 'not_configured' };
  }

  const base = resolvePostizApiBase();
  const auth = resolvePostizAuthHeader();
  if (!base || !auth) {
    return { ok: false, reason: 'not_configured' };
  }

  const params = new URLSearchParams({
    startDate: window.from.toISOString(),
    endDate: window.to.toISOString(),
  });

  const url = `${base.replace(/\/+$/, '')}/posts?${params.toString()}`;

  try {
    const json = await fetchJsonWithTimeout<PostizPostsResponse>(url, {
      method: 'GET',
      headers: {
        Authorization: auth,
        Accept: 'application/json',
      },
    });
    const rows = json.posts ?? [];
    const items = mergeUniqueCalendarItems(
      rows
        .map((row) => mapPostizPostToCalendarItem(row))
        .filter((row): row is EditorialCalendarItem => row !== null),
    );
    return { ok: true, data: items };
  } catch (error) {
    console.error('[redaksjonell-kalender] postiz fetch failed', error);
    return { ok: false, reason: 'unavailable' };
  }
}