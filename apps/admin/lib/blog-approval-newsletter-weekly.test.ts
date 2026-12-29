import assert from 'node:assert/strict';
import {
  buildBlogApprovalNewsletterItem,
  isBlogPostActuallyPublished,
} from '@/lib/admin/publishing-studio/blog-approval-newsletter-item';
import {
  validateWeeklySourcesBlogUrls,
  weeklyBlogUrlsIncludeItemUrl,
  extractStoredWeeklyBlogUrls,
  WEEKLY_INGEST_BLOG_URLS_MAX,
  WEEKLY_BLOG_URL_MAX_LENGTH,
} from '@/lib/admin/publishing-studio/newsletter-blog-url-dedupe';
import {
  blogPostAlreadyInOpenWeeklyDraft,
  pickNewestOpenWeeklyNewsletterDraft,
  weeklyNewsletterFingerprintsForLookup,
  newsletterAppendOptimisticPinsMatch,
  BLOG_NEWSLETTER_DEFER_NOT_PUBLISHED_MESSAGE,
  BLOG_NEWSLETTER_DEFER_NO_OPEN_DRAFT_MESSAGE,
} from '@/lib/admin/publishing-studio/newsletter-weekly-append';
import { buildNewsletterBodyWhenAddingBlogItem } from '@/lib/admin/publishing-studio/newsletter-blog-append';
import { newsletterItemSchema } from '@/lib/admin/publishing-studio/schemas';

assert.equal(isBlogPostActuallyPublished('published'), true);
assert.equal(isBlogPostActuallyPublished('draft'), false);

assert.equal(BLOG_NEWSLETTER_DEFER_NOT_PUBLISHED_MESSAGE.length > 10, true);
assert.equal(BLOG_NEWSLETTER_DEFER_NO_OPEN_DRAFT_MESSAGE.includes('Fredagens'), true);

const longTitle = 'å'.repeat(400);
const builtLong = buildBlogApprovalNewsletterItem({
  postId: '42',
  title: longTitle,
  url: 'https://www.folkets-meninger.no/blogg/test',
  excerpt: 'x'.repeat(600),
});
assert.equal(builtLong.ok, true);
if (builtLong.ok) {
  assert.equal(builtLong.item.title.length, 300);
  assert.equal(builtLong.item.teaser?.length, 500);
  assert.equal(newsletterItemSchema.safeParse(builtLong.item).success, true);
}

assert.equal(validateWeeklySourcesBlogUrls(null), null);
const tooMany = Array.from({ length: WEEKLY_INGEST_BLOG_URLS_MAX + 1 }, (_, i) => `https://x.test/${i}`);
assert.ok(validateWeeklySourcesBlogUrls({ blog_urls: tooMany })?.includes('maks'));

const normalized = extractStoredWeeklyBlogUrls({
  blog_urls: ['https://www.folkets-meninger.no/blogg/slug-a/'],
});
assert.ok(
  weeklyBlogUrlsIncludeItemUrl(normalized, {
    url: 'https://www.folkets-meninger.no/blogg/slug-a',
  }),
);

const weeklyRow = (
  overrides: Partial<{
    updatedAt: string;
    workflowStatus: 'til_godkjenning' | 'godkjent' | 'draft';
    scheduledAt: string | null;
    listmonkCampaignRef: string | null;
  }> = {},
) => ({
  updatedAt: '2026-01-01T00:00:00Z',
  generationFingerprint: 'weekly_newsletter:2026-W01',
  workflowStatus: 'til_godkjenning' as const,
  listmonkCampaignRef: null,
  scheduledAt: null,
  bodyHtml: '',
  weeklySources: null,
  ...overrides,
});

const picked = pickNewestOpenWeeklyNewsletterDraft([
  weeklyRow({ updatedAt: '2026-01-01T00:00:00Z' }),
  weeklyRow({ updatedAt: '2026-01-02T00:00:00Z' }),
]);
assert.equal(picked?.updatedAt, '2026-01-02T00:00:00Z');

assert.equal(
  pickNewestOpenWeeklyNewsletterDraft([weeklyRow({ workflowStatus: 'godkjent' })]),
  null,
);

assert.equal(
  pickNewestOpenWeeklyNewsletterDraft([weeklyRow({ listmonkCampaignRef: 'lm-1' })]),
  null,
);

const item = buildBlogApprovalNewsletterItem({
  postId: '9001',
  title: 'Tittel',
  url: 'https://www.folkets-meninger.no/blogg/slug-a',
  excerpt: null,
});
assert.equal(item.ok, true);
if (!item.ok) throw new Error('expected item');

assert.equal(
  blogPostAlreadyInOpenWeeklyDraft({
    item: item.item,
    itemsRaw: [item.item],
    weeklySourcesRaw: null,
    bodyHtml: '',
  }),
  true,
);

const cmsSlugItem = buildBlogApprovalNewsletterItem({
  postId: '900042',
  title: 'CMS-tittel',
  url: 'https://www.folkets-meninger.no/blogg/slug-a',
  excerpt: null,
});
assert.equal(cmsSlugItem.ok, true);
if (!cmsSlugItem.ok) throw new Error('expected cms item');
assert.equal(cmsSlugItem.item.id, 'blog:900042');

assert.equal(
  blogPostAlreadyInOpenWeeklyDraft({
    item: cmsSlugItem.item,
    itemsRaw: [],
    weeklySourcesRaw: null,
    bodyHtml: '<a href="https://www.folkets-meninger.no/blogg/slug-a">Les mer</a>',
  }),
  true,
);

assert.equal(
  blogPostAlreadyInOpenWeeklyDraft({
    item: cmsSlugItem.item,
    itemsRaw: [],
    weeklySourcesRaw: {
      blog_urls: ['https://www.folkets-meninger.no/blogg/slug-a'],
    },
    bodyHtml: '',
  }),
  true,
);

assert.equal(
  blogPostAlreadyInOpenWeeklyDraft({
    item: cmsSlugItem.item,
    itemsRaw: [],
    weeklySourcesRaw: null,
    bodyHtml: '<p>Ingen blogglenke ennå</p>',
  }),
  false,
);

const built = buildNewsletterBodyWhenAddingBlogItem({
  bodyHtml: '',
  introText: 'Intro',
  itemsRaw: [],
  newItem: item.item,
});
assert.ok(Array.isArray(built.items) && (built.items as unknown[]).length === 1);

const pins = {
  updatedAt: '2026-01-01T00:00:00Z',
  workflowStatus: 'til_godkjenning',
  scheduledAt: null,
  listmonkCampaignRef: null,
};
assert.equal(
  newsletterAppendOptimisticPinsMatch(pins, {
    ...pins,
    scheduledAt: null,
    listmonkCampaignRef: null,
  } as never),
  true,
);
assert.equal(
  newsletterAppendOptimisticPinsMatch(pins, {
    ...pins,
    scheduledAt: '2026-02-01T00:00:00.000Z',
  } as never),
  false,
);
assert.equal(
  newsletterAppendOptimisticPinsMatch(pins, {
    ...pins,
    listmonkCampaignRef: 'lm-99',
  } as never),
  false,
);

const fps = weeklyNewsletterFingerprintsForLookup(new Date('2026-01-07T12:00:00Z'));
assert.equal(fps.length, 2);
assert.ok(fps.every((fp) => fp.startsWith('weekly_newsletter:')));

console.log('apps/admin/lib/blog-approval-newsletter-weekly.test.ts: ok');