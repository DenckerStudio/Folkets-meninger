import { addOsloCalendarDays, startOfIsoWeekOslo } from '@/lib/admin/redaksjonell-kalender/oslo-week';
import {
  extractStoredWeeklyBlogUrls,
  weeklyBlogUrlsIncludeItemUrl,
} from '@/lib/admin/publishing-studio/newsletter-blog-url-dedupe';
import type { NewsletterDraftItem } from '@/lib/admin/publishing-studio/newsletter-checklist';
import {
  isNewsletterDraftUnscheduledOpen,
  isOpenWeeklyNewsletterTarget,
} from '@/lib/admin/publishing-studio/newsletter-draft-target';
import {
  blogSlugFromNewsletterItem,
  mergeRawNewsletterItems,
  newsletterBodyHtmlContainsBlogSlug,
} from '@/lib/admin/publishing-studio/newsletter-items-raw';
import type { NewsletterDraftRow } from '@/lib/admin/publishing-studio/service';
import { formatUtcDateYmd, weeklyNewsletterFingerprintForWeek } from '@/lib/admin/publishing-studio/newsletter-week';
import { isoWeekFromWeekStart } from '@/lib/research/argument-maps/iso-week';

export const BLOG_NEWSLETTER_DEFER_NOT_PUBLISHED_MESSAGE =
  'Innlegget kommer med i det ukentlige nyhetsbrevet etter at det er publisert.';

export const BLOG_NEWSLETTER_DEFER_NO_OPEN_DRAFT_MESSAGE =
  'Det finnes ikke et åpent ukenyhetsbrev å legge innlegget i nå. Fredagens nyhetsbrev henter automatisk de nyeste publiserte innleggene.';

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

export type NewsletterAppendOptimisticPins = {
  updatedAt: string;
  workflowStatus: string;
  scheduledAt: string | null;
  listmonkCampaignRef: string | null;
};

export function newsletterAppendOptimisticPinsFromRow(
  row: Pick<
    NewsletterDraftRow,
    'updatedAt' | 'workflowStatus' | 'scheduledAt' | 'listmonkCampaignRef'
  >,
): NewsletterAppendOptimisticPins {
  return {
    updatedAt: row.updatedAt,
    workflowStatus: row.workflowStatus,
    scheduledAt: row.scheduledAt,
    listmonkCampaignRef: row.listmonkCampaignRef,
  };
}

export function newsletterAppendOptimisticPinsMatch(
  pins: NewsletterAppendOptimisticPins,
  fresh: Pick<
    NewsletterDraftRow,
    'updatedAt' | 'workflowStatus' | 'scheduledAt' | 'listmonkCampaignRef'
  >,
): boolean {
  return (
    fresh.updatedAt === pins.updatedAt &&
    fresh.workflowStatus === pins.workflowStatus &&
    (fresh.scheduledAt ?? null) === (pins.scheduledAt ?? null) &&
    (fresh.listmonkCampaignRef ?? null) === (pins.listmonkCampaignRef ?? null)
  );
}

export function isOpenWeeklyNewsletterAppendTarget(
  row: Pick<
    NewsletterDraftRow,
    | 'updatedAt'
    | 'workflowStatus'
    | 'listmonkCampaignRef'
    | 'scheduledAt'
    | 'generationFingerprint'
    | 'bodyHtml'
    | 'weeklySources'
  >,
): boolean {
  if (!isOpenWeeklyNewsletterTarget(row)) return false;
  return isNewsletterDraftUnscheduledOpen(row);
}

export function pickNewestOpenWeeklyNewsletterDraft<
  T extends Pick<
    NewsletterDraftRow,
    | 'updatedAt'
    | 'generationFingerprint'
    | 'workflowStatus'
    | 'listmonkCampaignRef'
    | 'scheduledAt'
    | 'bodyHtml'
    | 'weeklySources'
  >,
>(rows: T[]): T | null {
  const open = rows.filter((row) => isOpenWeeklyNewsletterAppendTarget(row));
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