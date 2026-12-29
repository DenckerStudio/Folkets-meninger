import { addOsloCalendarDays, startOfIsoWeekOslo } from '@/lib/admin/redaksjonell-kalender/oslo-week';
import {
  extractStoredWeeklyBlogUrls,
  weeklyBlogUrlsIncludeItemUrl,
} from '@/lib/admin/publishing-studio/newsletter-blog-url-dedupe';
import type { NewsletterDraftItem } from '@/lib/admin/publishing-studio/newsletter-checklist';
import { isOpenWeeklyNewsletterTarget } from '@/lib/admin/publishing-studio/newsletter-draft-target';
import {
  blogSlugFromNewsletterItem,
  mergeRawNewsletterItems,
  newsletterBodyHtmlContainsBlogSlug,
} from '@/lib/admin/publishing-studio/newsletter-items-raw';
import type { NewsletterDraftRow } from '@/lib/admin/publishing-studio/service';
import { formatUtcDateYmd, weeklyNewsletterFingerprintForWeek } from '@/lib/admin/publishing-studio/newsletter-week';
import { isoWeekFromWeekStart } from '@/lib/research/argument-maps/iso-week';

export const BLOG_NEWSLETTER_DEFER_WHEN_UNPUBLISHED_MESSAGE =
  'Innlegget kommer automatisk med i neste ukentlige nyhetsbrev når det er publisert.';

export const BLOG_NEWSLETTER_DEFER_SCHEDULED_MESSAGE =
  'Innlegget kommer med i det ukentlige nyhetsbrevet etter at det er publisert.';

export function previousOsloIsoWeekKey(now: Date = new Date()): string {
  const monday = startOfIsoWeekOslo(now);
  const previousMonday = addOsloCalendarDays(monday, -7);
  return isoWeekFromWeekStart(formatUtcDateYmd(previousMonday)) ?? '';
}

export function isoWeekKeysForWeeklyNewsletterLookup(now: Date = new Date()): string[] {
  const current = isoWeekFromWeekStart(formatUtcDateYmd(startOfIsoWeekOslo(now))) ?? '';
  const previous = previousOsloIsoWeekKey(now);
  const keys = [current, previous].filter((value, index, all) => Boolean(value) && all.indexOf(value) === index);
  return keys;
}

export function weeklyNewsletterFingerprintsForLookup(now: Date = new Date()): string[] {
  return isoWeekKeysForWeeklyNewsletterLookup(now).map((weekKey) =>
    weeklyNewsletterFingerprintForWeek(weekKey),
  );
}

export function pickNewestOpenWeeklyNewsletterDraft<
  T extends Pick<NewsletterDraftRow, 'updatedAt' | 'generationFingerprint' | 'workflowStatus' | 'listmonkCampaignRef' | 'scheduledAt' | 'bodyHtml' | 'weeklySources'>,
>(rows: T[]): T | null {
  const open = rows.filter((row) =>
    isOpenWeeklyNewsletterTarget({
      workflowStatus: row.workflowStatus,
      listmonkCampaignRef: row.listmonkCampaignRef,
      scheduledAt: row.scheduledAt,
      generationFingerprint: row.generationFingerprint,
      bodyHtml: row.bodyHtml,
      weeklySources: row.weeklySources,
    }),
  );
  if (open.length === 0) return null;
  return [...open].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null;
}

export function blogPostAlreadyInOpenWeeklyDraft(input: {
  item: Pick<NewsletterDraftItem, 'id' | 'url'>;
  itemsRaw: unknown;
  weeklySourcesRaw: unknown;
  bodyHtml: string;
}): boolean {
  if (
    weeklyBlogUrlsIncludeItemUrl(
      extractStoredWeeklyBlogUrls(input.weeklySourcesRaw),
      input.item,
    )
  ) {
    return true;
  }
  if (!mergeRawNewsletterItems(input.itemsRaw, input.item as NewsletterDraftItem).added) {
    return true;
  }
  const slug = blogSlugFromNewsletterItem(input.item);
  if (slug && newsletterBodyHtmlContainsBlogSlug(input.bodyHtml, slug)) {
    return true;
  }
  return false;
}

export function blogNewsletterDeferralMessage(input: {
  cmsStatus: 'published' | 'draft';
  publishedAt: string | null;
}): string {
  if (input.cmsStatus !== 'published' && input.publishedAt?.trim()) {
    return BLOG_NEWSLETTER_DEFER_SCHEDULED_MESSAGE;
  }
  return BLOG_NEWSLETTER_DEFER_WHEN_UNPUBLISHED_MESSAGE;
}