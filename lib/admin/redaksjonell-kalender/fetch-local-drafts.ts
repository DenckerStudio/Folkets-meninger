import {
  listNewsletterDraftsForAdmin,
  listSomeDraftsForAdmin,
} from '@/lib/admin/publishing-studio/service';
import type { ChannelFetchResult } from '@/lib/admin/redaksjonell-kalender/http';
import {
  mapLocalNewsletterDraftToCalendarItem,
  mapLocalNewsletterDraftUnscheduledItem,
  mapLocalSomeDraftToCalendarItem,
  mapLocalSomeDraftUnscheduledItem,
  mergeUniqueCalendarItems,
} from '@/lib/admin/redaksjonell-kalender/normalize';
import type { EditorialCalendarItem } from '@/lib/admin/redaksjonell-kalender/types';

function inWindow(iso: string | null | undefined, window: { from: Date; to: Date }): boolean {
  if (!iso?.trim()) return false;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return false;
  return ms >= window.from.getTime() && ms <= window.to.getTime();
}

export type LocalPublishingCalendarBuckets = {
  scheduled: EditorialCalendarItem[];
  unscheduled: EditorialCalendarItem[];
};

export async function fetchLocalPublishingCalendarItems(
  window: { from: Date; to: Date },
  now = new Date(),
): Promise<ChannelFetchResult<LocalPublishingCalendarBuckets>> {
  const [someLoaded, newsletterLoaded] = await Promise.all([
    listSomeDraftsForAdmin(),
    listNewsletterDraftsForAdmin(),
  ]);

  if (someLoaded.tableMissing && newsletterLoaded.tableMissing) {
    return { ok: false, reason: 'not_configured' };
  }

  const scheduled: EditorialCalendarItem[] = [];
  const unscheduled: EditorialCalendarItem[] = [];

  if (!someLoaded.tableMissing) {
    for (const draft of someLoaded.drafts) {
      const pending = mapLocalSomeDraftUnscheduledItem(draft);
      if (pending) {
        unscheduled.push(pending);
        continue;
      }
      if (inWindow(draft.scheduledAt, window)) {
        const item = mapLocalSomeDraftToCalendarItem(draft, now);
        if (item) scheduled.push(item);
      }
    }
  }

  if (!newsletterLoaded.tableMissing) {
    for (const draft of newsletterLoaded.drafts) {
      const pending = mapLocalNewsletterDraftUnscheduledItem(draft);
      if (pending) {
        unscheduled.push(pending);
        continue;
      }
      if (inWindow(draft.scheduledAt, window)) {
        const item = mapLocalNewsletterDraftToCalendarItem(draft, now);
        if (item) scheduled.push(item);
      }
    }
  }

  return {
    ok: true,
    data: {
      scheduled: mergeUniqueCalendarItems(scheduled),
      unscheduled: mergeUniqueCalendarItems(unscheduled),
    },
  };
}

/** @deprecated Bruk fetchLocalPublishingCalendarItems */
export async function fetchLocalSomeCalendarItems(
  window: { from: Date; to: Date },
  now = new Date(),
): Promise<ChannelFetchResult<EditorialCalendarItem[]>> {
  const loaded = await fetchLocalPublishingCalendarItems(window, now);
  if (!loaded.ok) return loaded;
  return { ok: true, data: loaded.data.scheduled.filter((i) => i.channel === 'some') };
}

/** @deprecated Bruk fetchLocalPublishingCalendarItems */
export async function fetchLocalNewsletterCalendarItems(
  window: { from: Date; to: Date },
  now = new Date(),
): Promise<ChannelFetchResult<EditorialCalendarItem[]>> {
  const loaded = await fetchLocalPublishingCalendarItems(window, now);
  if (!loaded.ok) return loaded;
  return { ok: true, data: loaded.data.scheduled.filter((i) => i.channel === 'nyhetsbrev') };
}