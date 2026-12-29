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
  dedupeRawNewsletterItems,
  mergeRawNewsletterItems,
  newsletterBodyHtmlContainsBlogSlug,
  newsletterItemsForHtmlFromRaw,
  newsletterItemsShareBlogIdentity,
  normalizeNewsletterItemUrl,
} from '@/lib/admin/publishing-studio/newsletter-items-raw';

export {
  draftHasIngestedWeeklyContent,
  isNewsletterDraftUnscheduledOpen,
  isOpenBlogApprovalHoldingTarget,
  isOpenWeeklyNewsletterTarget,
} from '@/lib/admin/publishing-studio/newsletter-draft-target';

export {
  blogApprovalHoldingWeekFingerprint,
  currentOsloIsoWeekKey,
  weeklyNewsletterFingerprintForWeek,
} from '@/lib/admin/publishing-studio/newsletter-week';

export {
  isPastWeeklyNewsletterBlogHoldingCutoffOslo,
  nextIsoWeekKeyAfter,
  shouldRouteBlogApprovalToNextWeekHolding,
} from '@/lib/admin/publishing-studio/newsletter-holding-week-routing';

export {
  buildInitialHoldingNewsletterBody,
  buildNewsletterBodyWhenAddingBlogItem,
} from '@/lib/admin/publishing-studio/newsletter-blog-append';

export {
  extractStoredWeeklyBlogUrls,
  recordBlogItemUrlInWeeklySources,
  validateWeeklySourcesBlogUrls,
  weeklyBlogUrlsIncludeItemUrl,
  WEEKLY_INGEST_BLOG_URLS_MAX,
} from '@/lib/admin/publishing-studio/newsletter-blog-url-dedupe';

export function blogApprovalSomeFingerprint(
  slug: string,
  channel: PublishingStudioUiSomeChannel,
): string {
  return blogChannelGenerationFingerprint({ fingerprint: `blog:${slug.trim()}` }, channel);
}

export function blogApprovalNewsletterItemId(slug: string): string {
  return `blog:${slug.trim()}`;
}

export function isBlogPostEligibleForChannelDrafts(input: {
  status: 'draft' | 'published';
  reviewState: string | null | undefined;
}): boolean {
  if (input.status === 'published') return true;
  return input.reviewState === 'godkjent';
}