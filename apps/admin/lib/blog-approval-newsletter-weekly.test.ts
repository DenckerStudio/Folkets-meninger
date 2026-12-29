import assert from 'node:assert/strict';
import {
  validateWeeklySourcesBlogUrls,
  weeklyBlogUrlsIncludeItemUrl,
  extractStoredWeeklyBlogUrls,
  WEEKLY_INGEST_BLOG_URLS_MAX,
  WEEKLY_BLOG_URL_MAX_LENGTH,
} from '@/lib/admin/publishing-studio/newsletter-blog-url-dedupe';
import {
  blogNewsletterDeferralMessage,
  blogPostAlreadyInOpenWeeklyDraft,
  pickNewestOpenWeeklyNewsletterDraft,
  weeklyNewsletterFingerprintsForLookup,
  BLOG_NEWSLETTER_DEFER_SCHEDULED_MESSAGE,
  BLOG_NEWSLETTER_DEFER_WHEN_UNPUBLISHED_MESSAGE,
} from '@/lib/admin/publishing-studio/newsletter-weekly-append';
import { buildNewsletterBodyWhenAddingBlogItem } from '@/lib/admin/publishing-studio/newsletter-blog-append';
import type { NewsletterDraftItem } from '@/lib/admin/publishing-studio/newsletter-checklist';

assert.equal(validateWeeklySourcesBlogUrls(null), null);
assert.equal(validateWeeklySourcesBlogUrls({ blog_urls: ['https://example.com/a'] }), null);

const tooMany = Array.from({ length: WEEKLY_INGEST_BLOG_URLS_MAX + 1 }, (_, i) => `https://x.test/${i}`);
assert.ok(validateWeeklySourcesBlogUrls({ blog_urls: tooMany })?.includes('maks'));

const longUrl = `https://example.com/${'a'.repeat(WEEKLY_BLOG_URL_MAX_LENGTH)}`;
assert.ok(validateWeeklySourcesBlogUrls({ blog_urls: [longUrl] })?.includes('2048'));

assert.ok(validateWeeklySourcesBlogUrls({ blog_urls: ['not-a-url'] }));

const normalized = extractStoredWeeklyBlogUrls({
  blog_urls: ['https://www.folkets-meninger.no/blogg/slug-a/'],
});
assert.ok(
  weeklyBlogUrlsIncludeItemUrl(normalized, {
    url: 'https://www.folkets-meninger.no/blogg/slug-a',
  }),
);

assert.equal(
  blogNewsletterDeferralMessage({ cmsStatus: 'draft', publishedAt: null }),
  BLOG_NEWSLETTER_DEFER_WHEN_UNPUBLISHED_MESSAGE,
);
assert.equal(
  blogNewsletterDeferralMessage({
    cmsStatus: 'draft',
    publishedAt: '2026-12-30T10:00:00Z',
  }),
  BLOG_NEWSLETTER_DEFER_SCHEDULED_MESSAGE,
);

const weeklyRow = (
  overrides: Partial<{
    updatedAt: string;
    workflowStatus: 'til_godkjenning' | 'godkjent' | 'draft';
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

const item: NewsletterDraftItem = {
  id: 'blog:slug-a',
  kind: 'blog',
  title: 'Tittel',
  url: 'https://www.folkets-meninger.no/blogg/slug-a',
  teaser: null,
  eventDate: null,
};

assert.equal(
  blogPostAlreadyInOpenWeeklyDraft({
    item,
    itemsRaw: [item],
    weeklySourcesRaw: null,
    bodyHtml: '',
  }),
  true,
);

assert.equal(
  blogPostAlreadyInOpenWeeklyDraft({
    item,
    itemsRaw: [],
    weeklySourcesRaw: { blog_urls: ['https://www.folkets-meninger.no/blogg/slug-a'] },
    bodyHtml: '',
  }),
  true,
);

assert.equal(
  blogPostAlreadyInOpenWeeklyDraft({
    item,
    itemsRaw: [],
    weeklySourcesRaw: null,
    bodyHtml: '<a href="https://www.folkets-meninger.no/blogg/slug-a">Les mer</a>',
  }),
  true,
);

const built = buildNewsletterBodyWhenAddingBlogItem({
  bodyHtml: '',
  introText: 'Intro',
  itemsRaw: [],
  newItem: item,
});
assert.ok(Array.isArray(built.items) && (built.items as unknown[]).length === 1);
assert.match(built.bodyHtml, /slug-a/);

const fps = weeklyNewsletterFingerprintsForLookup(new Date('2026-01-07T12:00:00Z'));
assert.equal(fps.length, 2);
assert.ok(fps.every((fp) => fp.startsWith('weekly_newsletter:')));

console.log('apps/admin/lib/blog-approval-newsletter-weekly.test.ts: ok');