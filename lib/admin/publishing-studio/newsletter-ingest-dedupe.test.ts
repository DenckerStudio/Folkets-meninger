import assert from 'node:assert/strict';
import {
  extractIngestBlogUrls,
  holdingBlogItemAlreadyInWeeklyBody,
  newsletterBodyHtmlContainsBlogTitle,
  validateWeeklySourcesBlogUrls,
} from '@/lib/admin/publishing-studio/newsletter-ingest-dedupe';
import { weeklyNewsletterOpsIngestSchema } from '@/lib/admin/publishing-studio/schemas';

const shortLink = 'https://lenke.heyklever.app/abc';

assert.equal(
  holdingBlogItemAlreadyInWeeklyBody({
    bodyHtml: `<a href="${shortLink}">Les mer</a>`,
    item: {
      id: 'blog:skatt',
      title: 'Skatt i 2027',
      url: shortLink,
    },
    ingestBlogUrls: [shortLink],
  }),
  true,
);

assert.equal(newsletterBodyHtmlContainsBlogTitle('<strong>Skatt &amp; sparing</strong>', 'Skatt & sparing'), true);

assert.deepEqual(
  extractIngestBlogUrls({
    blog_urls: ['https://lenke.heyklever.app/x/', shortLink],
    windowLabel: 'uke 1',
  }),
  ['https://lenke.heyklever.app/x', shortLink],
);

assert.equal(validateWeeklySourcesBlogUrls({ blog_urls: ['not-a-url'] }), 'weekly_sources.blog_urls inneholder en ugyldig nettadresse.');

const validBody = {
  name: 'Ukentlig n8n',
  subject: 'Ukens oppdatering',
  preheader: 'Kort',
  body_html: '<section><p>Minimum HTML-lengde for validering i testene.</p></section>',
  weekly_sources: { blog_urls: [shortLink], windowLabel: 'uke 52' },
  internal_fact_receipt: {},
  week_key: '2026-W52',
};
assert.equal(weeklyNewsletterOpsIngestSchema.safeParse(validBody).success, true);

console.log('lib/admin/publishing-studio/newsletter-ingest-dedupe.test.ts: ok');