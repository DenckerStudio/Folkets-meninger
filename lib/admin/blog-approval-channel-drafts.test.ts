import assert from 'node:assert/strict';
import {
  appendBlogApprovalFactReceipt,
  blogApprovalNewsletterItemId,
  blogApprovalSomeBodyFromTitleFallback,
  blogApprovalSomeFingerprint,
  ensureNewsletterBodyHtmlFromStudioFields,
  escapeNewsletterHtml,
  insertNewsletterHtmlBlock,
  isBlogPostEligibleForChannelDrafts,
  isOpenBlogApprovalHoldingTarget,
  isOpenWeeklyNewsletterTarget,
  mergeRawNewsletterItems,
  newsletterBodyHtmlContainsBlogSlug,
  renderNewsletterBlogItemBlock,
} from '@/lib/admin/blog-approval-channel-drafts-pure';
import { publicBlogPostHref } from '@/lib/admin/public-app-link-urls';
import { normalizeLongUrlForShlinkMatch, findShlinkShortUrlByLongUrl } from '@/lib/admin/shlink/find-short-url-by-long';
import {
  composeSomePostText,
  effectiveSomeTextLength,
} from '@/lib/admin/publishing-studio/channels';
import { truncatePostBodyToLimit } from '@/lib/admin/publishing-studio/some-motor/text-complete';

assert.equal(blogApprovalSomeFingerprint('min-slug', 'x'), 'blog:min-slug:x');
assert.equal(blogApprovalNewsletterItemId('foo-bar'), 'blog:foo-bar');

assert.equal(
  isBlogPostEligibleForChannelDrafts({ status: 'published', reviewState: 'ny' }),
  true,
);
assert.equal(
  isBlogPostEligibleForChannelDrafts({ status: 'draft', reviewState: 'til_vurdering' }),
  false,
);

assert.equal(
  isOpenWeeklyNewsletterTarget({
    workflowStatus: 'til_godkjenning',
    listmonkCampaignRef: null,
    scheduledAt: null,
    generationFingerprint: 'weekly_newsletter:2026-W01',
    bodyHtml: '',
    weeklySources: null,
  }),
  true,
);

assert.equal(
  isOpenBlogApprovalHoldingTarget({
    workflowStatus: 'til_godkjenning',
    listmonkCampaignRef: null,
    scheduledAt: null,
    generationFingerprint: 'manual-newsletter:foo',
    bodyHtml: '',
    weeklySources: null,
  }),
  false,
);

const baseItem = {
  id: 'blog:slug-a',
  kind: 'blog' as const,
  title: 'Tittel & «sitat»',
  url: 'https://www.folkets-meninger.no/blogg/slug-a',
  teaser: 'Teaser <script>',
  eventDate: null,
};

const mergedOnce = mergeRawNewsletterItems([], baseItem);
assert.equal(mergedOnce.added, true);

const block = renderNewsletterBlogItemBlock(baseItem);
assert.match(block, /Tittel &amp; «sitat»/);
assert.doesNotMatch(block, /<script>/);

const withIntro = ensureNewsletterBodyHtmlFromStudioFields({
  bodyHtml: '',
  introText: 'Intro',
  items: [baseItem],
});
const appended = insertNewsletterHtmlBlock(withIntro, block);
assert.match(appended, /Intro/);

assert.equal(
  newsletterBodyHtmlContainsBlogSlug(
    `<a href="https://www.folkets-meninger.no/blogg/slug-a">x</a>`,
    'slug-a',
  ),
  true,
);

const receipt = appendBlogApprovalFactReceipt({ schema: 'x' }, {
  postId: '900002',
  slug: 'slug-a',
  factText: 'Sjekket kilder',
});
assert.equal((receipt as { blogApprovalEntries: unknown[] }).blogApprovalEntries.length, 1);

assert.equal(
  publicBlogPostHref('min-slug'),
  'https://www.folkets-meninger.no/blogg/min-slug',
);

const normalizedTrailing = normalizeLongUrlForShlinkMatch('https://www.folkets-meninger.no/blogg/x/');
const found = findShlinkShortUrlByLongUrl(
  [
    {
      shortCode: 'abc',
      shortUrl: 'https://l.test/abc',
      longUrl: 'https://www.folkets-meninger.no/blogg/x',
      dateCreated: null,
      tags: [],
      visitCount: 0,
    },
  ],
  normalizedTrailing,
);
assert.ok(found);

const longTitle =
  'Dette er en svært lang tittel som ikke får plass i X-grensen når vi legger til lenke og hashtag i den ferdige posten.';
const fallbackBody = blogApprovalSomeBodyFromTitleFallback(
  'x',
  longTitle,
  'https://www.folkets-meninger.no/blogg/x',
);
assert.ok(fallbackBody.length > 0);
const composedLen = effectiveSomeTextLength(
  'x',
  composeSomePostText({
    body: fallbackBody,
    linkUrl: 'https://www.folkets-meninger.no/blogg/x',
    hashtags: ['#FolketsMeninger'],
  }),
);
assert.ok(composedLen <= 280);

const longBody =
  'Dette er en lengre setning som beskriver saken. Enda en setning som ikke får plass i grensen for kanalen.';
const truncated = truncatePostBodyToLimit(longBody, 80, (candidateBody) =>
  effectiveSomeTextLength(
    'x',
    composeSomePostText({
      body: candidateBody,
      linkUrl: 'https://www.folkets-meninger.no/blogg/x',
      hashtags: ['#FolketsMeninger'],
    }),
  ),
);
assert.ok(truncated.length > 0);

assert.equal(escapeNewsletterHtml('<a & "b">'), '&lt;a &amp; &quot;b&quot;&gt;');

console.log('lib/admin/blog-approval-channel-drafts.test.ts: ok');