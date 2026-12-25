import { EDITORIAL_BLOG_PUBLISHED_LOOKBACK_DAYS } from '@/lib/admin/redaksjonell-kalender/constants';
import type { ChannelFetchResult } from '@/lib/admin/redaksjonell-kalender/http';
import { mapBlogPostToCalendarItems, mergeUniqueCalendarItems } from '@/lib/admin/redaksjonell-kalender/normalize';
import type { EditorialCalendarItem } from '@/lib/admin/redaksjonell-kalender/types';
import { getCmsEditorKey, isCmsConfigured, payloadFetchList } from '@/lib/cms/payload-client';
import type { PayloadPost } from '@/lib/cms/types';

const MS_PER_DAY = 86_400_000;

export async function fetchBloggCalendarItems(
  window: { from: Date; to: Date },
  now: Date,
): Promise<ChannelFetchResult<EditorialCalendarItem[]>> {
  if (!isCmsConfigured()) {
    return { ok: false, reason: 'not_configured' };
  }

  const apiKey = getCmsEditorKey() ?? process.env.CMS_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, reason: 'not_configured' };
  }

  const lookbackIso = new Date(
    now.getTime() - EDITORIAL_BLOG_PUBLISHED_LOOKBACK_DAYS * MS_PER_DAY,
  ).toISOString();

  try {
    const [drafts, published] = await Promise.all([
      payloadFetchList<PayloadPost>(
        'posts',
        {
          depth: 0,
          draft: true,
          limit: 80,
          sort: '-updatedAt',
          'where[_status][equals]': 'draft',
        },
        { apiKey, allowIsrCache: false },
      ),
      payloadFetchList<PayloadPost>(
        'posts',
        {
          depth: 0,
          limit: 120,
          sort: '-publishedAt',
          'where[_status][equals]': 'published',
          'where[publishedAt][greater_than]': lookbackIso,
        },
        { apiKey, allowIsrCache: false },
      ),
    ]);

    const items: EditorialCalendarItem[] = [];
    for (const post of [...(drafts.docs ?? []), ...(published.docs ?? [])]) {
      items.push(...mapBlogPostToCalendarItems(post, now));
    }

    const filtered = mergeUniqueCalendarItems(items).filter((item) => {
      const ms = Date.parse(item.calendarAt);
      if (Number.isNaN(ms)) return false;
      return ms >= window.from.getTime() && ms <= window.to.getTime();
    });

    return { ok: true, data: filtered };
  } catch (error) {
    console.error('[redaksjonell-kalender] cms fetch failed', error);
    return { ok: false, reason: 'unavailable' };
  }
}