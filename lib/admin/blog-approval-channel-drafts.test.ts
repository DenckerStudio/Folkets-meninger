import assert from 'node:assert/strict';
import {
  appendBlogApprovalFactReceipt,
  appendBlogItemToNewsletterBodyHtml,
  blogApprovalNewsletterItemId,
  blogApprovalSomeFingerprint,
  blogApprovalStandaloneNewsletterFingerprint,
  escapeNewsletterHtml,
  isBlogPostEligibleForChannelDrafts,
  isNewsletterDraftOpenForBlogAppend,
  mergeNewsletterBlogItem,
  mergeWeeklyNewsletterIngestBodyHtml,
  newsletterBodyHtmlContainsUrl,
  pickOpenNewsletterDraft,
  renderNewsletterBlogItemBlock,
} from '@/lib/admin/blog-approval-channel-drafts-pure';
import { publicBlogPostHref } from '@/lib/admin/public-app-link-urls';
import { normalizeLongUrlForShlinkMatch, findShlinkShortUrlByLongUrl } from '@/lib/admin/shlink/find-short-url-by-long';
import { truncatePostBodyToLimit } from '@/lib/admin/publishing-studio/some-motor/text-complete';
import { composeSomePostText, effectiveSomeTextLength } from '@/lib/admin/publishing-studio/channels';

assert.equal(blogApprovalSomeFingerprint('min-slug', 'x'), 'blog:min-slug:x');
assert.equal(blogApprovalSomeFingerprint('min-slug', 'bluesky'), 'blog:min-slug:bluesky');

assert.equal(blogApprovalNewsletterItemId('foo-bar'), 'blog:foo-bar');
assert.equal(blogApprovalStandaloneNewsletterFingerprint('post-1'), 'blog_approval_newsletter:post-1');

assert.equal(
  isBlogPostEligibleForChannelDrafts({ status: 'published', reviewState: 'ny' }),
  true,
);
assert.equal(
  isBlogPostEligibleForChannelDrafts({ status: 'draft', reviewState: 'godkjent' }),
  true,
);
assert.equal(
  isBlogPostEligibleForChannelDrafts({ status: 'draft', reviewState: 'til_vurdering' }),
  false,
);

assert.equal(isNewsletterDraftOpenForBlogAppend({ workflowStatus: 'til_godkjenning', listmonkCampaignRef: null }), true);
assert.equal(isNewsletterDraftOpenForBlogAppend({ workflowStatus: 'draft', listmonkCampaignRef: null }), true);
assert.equal(isNewsletterDraftOpenForBlogAppend({ workflowStatus: 'scheduled', listmonkCampaignRef: null }), false);
assert.equal(
  isNewsletterDraftOpenForBlogAppend({ workflowStatus: 'til_godkjenning', listmonkCampaignRef: 'lm-1' }),
  false,
);

const rows = [
  { id: 'a', workflowStatus: 'draft', listmonkCampaignRef: null },
  { id: 'b', workflowStatus: 'til_godkjenning', listmonkCampaignRef: null },
  { id: 'c', workflowStatus: 'scheduled', listmonkCampaignRef: null },
];
assert.equal(pickOpenNewsletterDraft(rows)?.id, 'b');

const baseItem = {
  id: 'blog:slug-a',
  kind: 'blog' as const,
  title: 'Tittel & «sitat»',
  url: 'https://www.folkets-meninger.no/blogg/slug-a',
  teaser: 'Teaser <script>',
  eventDate: null,
};

const mergedOnce = mergeNewsletterBlogItem([], baseItem);
assert.equal(mergedOnce.added, true);

const block = renderNewsletterBlogItemBlock(baseItem);
assert.match(block, /Tittel &amp; «sitat»/);
assert.match(block, /Teaser &lt;script&gt;/);
assert.doesNotMatch(block, /<script>/);

const appended = appendBlogItemToNewsletterBodyHtml('<section>Ukentlig</section>', baseItem);
assert.equal(appended.added, true);
assert.match(appended.bodyHtml, /Ukentlig/);
assert.match(appended.bodyHtml, /Les blogginnlegget/);

const again = appendBlogItemToNewsletterBodyHtml(appended.bodyHtml, baseItem);
assert.equal(again.added, false);

assert.equal(
  newsletterBodyHtmlContainsUrl(
    `<a href="https://www.folkets-meninger.no/blogg/slug-a">x</a>`,
    'https://www.folkets-meninger.no/blogg/slug-a/',
  ),
  true,
);

const weeklyBase = '<section><p>Ukens innhold</p></section>';
const mergedWeekly = mergeWeeklyNewsletterIngestBodyHtml(weeklyBase, mergedOnce.items);
assert.match(mergedWeekly, /Ukens innhold/);
assert.match(mergedWeekly, /slug-a/);

const receipt = appendBlogApprovalFactReceipt({ schema: 'x' }, {
  postId: '900002',
  slug: 'slug-a',
  factText: 'Sjekket kilder',
});
const entries = (receipt as { blogApprovalEntries: unknown[] }).blogApprovalEntries;
assert.equal(entries.length, 1);
const receipt2 = appendBlogApprovalFactReceipt(receipt, {
  postId: '900002',
  slug: 'slug-a',
  factText: null,
});
assert.equal((receipt2 as { blogApprovalEntries: unknown[] }).blogApprovalEntries.length, 1);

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

const longBody =
  'Dette er en lengre setning som beskriver saken. Enda en setning som ikke får plass i grensen for kanalen.';
const limit = 80;
const composedLength = (candidateBody: string) =>
  effectiveSomeTextLength(
    'x',
    composeSomePostText({
      body: candidateBody,
      linkUrl: 'https://www.folkets-meninger.no/blogg/x',
      hashtags: ['#FolketsMeninger'],
    }),
  );
const truncated = truncatePostBodyToLimit(longBody, limit, composedLength);
assert.ok(truncated.length > 0, 'truncatePostBodyToLimit should not return empty');

assert.equal(escapeNewsletterHtml('<a & "b">'), '&lt;a &amp; &quot;b&quot;&gt;');

console.log('lib/admin/blog-approval-channel-drafts.test.ts: ok');