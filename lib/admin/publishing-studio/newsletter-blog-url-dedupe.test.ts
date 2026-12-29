import assert from 'node:assert/strict';
import {
  extractStoredWeeklyBlogUrls,
  recordBlogItemUrlInWeeklySources,
  validateWeeklySourcesBlogUrls,
  weeklyBlogUrlsIncludeItemUrl,
} from '@/lib/admin/publishing-studio/newsletter-blog-url-dedupe';

const shortLink = 'https://lenke.heyklever.app/abc';
const longLink = 'https://www.folkets-meninger.no/blogg/skatt';

assert.equal(
  weeklyBlogUrlsIncludeItemUrl([shortLink], { url: shortLink }),
  true,
);
assert.equal(
  weeklyBlogUrlsIncludeItemUrl([shortLink], { url: longLink }),
  false,
);

const recorded = recordBlogItemUrlInWeeklySources({ blog_urls: [shortLink] }, longLink);
assert.deepEqual(extractStoredWeeklyBlogUrls(recorded), [shortLink, longLink]);

assert.equal(validateWeeklySourcesBlogUrls({ blog_urls: ['not-a-url'] }), 'weekly_sources.blog_urls inneholder en ugyldig nettadresse.');

console.log('lib/admin/publishing-studio/newsletter-blog-url-dedupe.test.ts: ok');