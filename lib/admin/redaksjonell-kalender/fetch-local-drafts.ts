import {
  listNewsletterDraftsForAdmin,
  listSomeDraftsForAdmin,
} from '@/lib/admin/publishing-studio/service';
import type { ChannelFetchResult } from '@/lib/admin/redaksjonell-kalender/http';
import { mapLocalNewsletterDraftToCalendarItem, mapLocalSomeDraftToCalendarItem } from '@/lib/admin/redaksjonell-kalender/normalize';
import type { EditorialCalendarItem } from '@/lib/admin/redaksjonell-kalender/types';

function inWindow(iso: string | null | undefined, window: { from: Date; to: Date }): boolean {
  if (!iso?.trim()) return false;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return false;
  return ms >= window.from.getTime() && ms <= window.to.getTime();
}

function filterDraftsByWindow<T extends { scheduledAt: string | null }>(
  drafts: T[],
  window: { from: Date; to: Date },
): T[] {
  return drafts.filter((draft) => inWindow(draft.scheduledAt, window));
}

export async function fetchLocalSomeCalendarItems(
  window: { from: Date; to: Date },
  now = new Date(),
): Promise<ChannelFetchResult<EditorialCalendarItem[]>> {
  const loaded = await listSomeDraftsForAdmin();
  if (loaded.tableMissing) {
    return { ok: false, reason: 'not_configured' };
  }

  const items: EditorialCalendarItem[] = [];
  for (const draft of filterDraftsByWindow(loaded.drafts, window)) {
    const item = mapLocalSomeDraftToCalendarItem(draft, now);
    if (item) items.push(item);
  }
  return { ok: true, data: items };
}

export async function fetchLocalNewsletterCalendarItems(
  window: { from: Date; to: Date },
  now = new Date(),
): Promise<ChannelFetchResult<EditorialCalendarItem[]>> {
  const loaded = await listNewsletterDraftsForAdmin();
  if (loaded.tableMissing) {
    return { ok: false, reason: 'not_configured' };
  }

  const items: EditorialCalendarItem[] = [];
  for (const draft of filterDraftsByWindow(loaded.drafts, window)) {
    const item = mapLocalNewsletterDraftToCalendarItem(draft, now);
    if (item) items.push(item);
  }
  return { ok: true, data: items };
}
