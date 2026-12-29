import {
  composeSomePostText,
  effectiveSomeTextLength,
  SOME_CHANNEL_CHAR_LIMITS,
  type PublishingStudioUiSomeChannel,
} from '@/lib/admin/publishing-studio/channels';
import { appendBlogApprovalFactReceipt } from '@/lib/admin/blog-approval-fact-receipt';
import { blogChannelGenerationFingerprint } from '@/lib/admin/publishing-studio/some-motor/generation-fingerprint';
import { truncatePostBodyToLimit } from '@/lib/admin/publishing-studio/some-motor/text-complete';

export { appendBlogApprovalFactReceipt };

export function blogApprovalSomeBodyFromTitleFallback(
  channel: PublishingStudioUiSomeChannel,
  title: string,
  linkUrl: string | null,
): string {
  const limit = SOME_CHANNEL_CHAR_LIMITS[channel];
  return truncatePostBodyToLimit(title.trim(), limit, (candidate) =>
    effectiveSomeTextLength(
      channel,
      composeSomePostText({
        body: candidate,
        linkUrl,
        hashtags: ['#FolketsMeninger'],
      }),
    ),
  );
}

export {
  escapeNewsletterHtml,
  insertNewsletterHtmlBlock,
  renderNewsletterBlogItemBlock,
  renderStudioNewsletterBodyHtml,
  ensureNewsletterBodyHtmlFromStudioFields,
} from '@/lib/admin/publishing-studio/newsletter-draft-html';

export {
  blogSlugFromNewsletterItem,
  mergeRawNewsletterItems,
  newsletterBodyHtmlContainsBlogSlug,
  newsletterItemsForHtmlFromRaw,
  newsletterItemsShareBlogIdentity,
  normalizeNewsletterItemUrl,
} from '@/lib/admin/publishing-studio/newsletter-items-raw';

export {
  isNewsletterDraftUnscheduledOpen,
  isOpenWeeklyNewsletterTarget,
} from '@/lib/admin/publishing-studio/newsletter-draft-target';

export { weeklyNewsletterFingerprintForWeek } from '@/lib/admin/publishing-studio/newsletter-week';

export {
  blogPostAlreadyInOpenWeeklyDraft,
  pickNewestOpenWeeklyNewsletterDraft,
  weeklyNewsletterFingerprintsForLookup,
  newsletterAppendOptimisticPinsFromRow,
  newsletterAppendOptimisticPinsMatch,
  BLOG_NEWSLETTER_DEFER_NOT_PUBLISHED_MESSAGE,
  BLOG_NEWSLETTER_DEFER_NO_OPEN_DRAFT_MESSAGE,
} from '@/lib/admin/publishing-studio/newsletter-weekly-append';

export {
  blogApprovalNewsletterItemId,
  buildBlogApprovalNewsletterItem,
  isBlogPostActuallyPublished,
} from '@/lib/admin/publishing-studio/blog-approval-newsletter-item';

export { buildNewsletterBodyWhenAddingBlogItem } from '@/lib/admin/publishing-studio/newsletter-blog-append';

export {
  extractStoredWeeklyBlogUrls,
  validateWeeklySourcesBlogUrls,
  weeklyBlogUrlsIncludeItemUrl,
  WEEKLY_INGEST_BLOG_URLS_MAX,
  WEEKLY_BLOG_URL_MAX_LENGTH,
} from '@/lib/admin/publishing-studio/newsletter-blog-url-dedupe';

export function blogApprovalSomeFingerprint(
  slug: string,
  channel: PublishingStudioUiSomeChannel,
): string {
  return blogChannelGenerationFingerprint({ fingerprint: `blog:${slug.trim()}` }, channel);
}

export function isBlogPostEligibleForChannelDrafts(input: {
  status: 'draft' | 'published';
  reviewState: string | null | undefined;
}): boolean {
  if (input.status === 'published') return true;
  return input.reviewState === 'godkjent';
}