import {
  isListmonkCalendarConfigured,
  resolveListmonkApiBase,
  resolveListmonkAuthHeader,
} from '@/lib/admin/redaksjonell-kalender/channel-env';
import { fetchJsonWithTimeout, type ChannelFetchResult } from '@/lib/admin/redaksjonell-kalender/http';
import {
  mapListmonkCampaignToCalendarItem,
  mergeUniqueCalendarItems,
  type ListmonkCampaignRow,
} from '@/lib/admin/redaksjonell-kalender/normalize';
import type { EditorialCalendarItem } from '@/lib/admin/redaksjonell-kalender/types';

type ListmonkCampaignsResponse = {
  data?: {
    results?: ListmonkCampaignRow[];
  };
};

export async function fetchListmonkCalendarItems(
  window: { from: Date; to: Date },
  now: Date,
): Promise<ChannelFetchResult<EditorialCalendarItem[]>> {
  if (!isListmonkCalendarConfigured()) {
    return { ok: false, reason: 'not_configured' };
  }

  const base = resolveListmonkApiBase();
  const auth = resolveListmonkAuthHeader();
  if (!base || !auth) {
    return { ok: false, reason: 'not_configured' };
  }

  const params = new URLSearchParams({
    page: '1',
    per_page: '100',
    no_body: 'true',
    order_by: 'updated_at',
    order: 'DESC',
  });

  const url = `${base.replace(/\/+$/, '')}/api/campaigns?${params.toString()}`;

  try {
    const json = await fetchJsonWithTimeout<ListmonkCampaignsResponse>(url, {
      method: 'GET',
      headers: {
        Authorization: auth,
        Accept: 'application/json',
      },
    });
    const rows = json.data?.results ?? [];
    const items = mergeUniqueCalendarItems(
      rows
        .map((row) => mapListmonkCampaignToCalendarItem(row, now))
        .filter((row): row is EditorialCalendarItem => row !== null),
    ).filter((item) => {
      const ms = Date.parse(item.calendarAt);
      if (Number.isNaN(ms)) return false;
      return ms >= window.from.getTime() && ms <= window.to.getTime();
    });
    return { ok: true, data: items };
  } catch (error) {
    console.error('[redaksjonell-kalender] listmonk fetch failed', error);
    return { ok: false, reason: 'unavailable' };
  }
}