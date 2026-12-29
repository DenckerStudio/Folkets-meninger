import assert from 'node:assert/strict';
import {
  blogSlugFromNewsletterItem,
  mergeRawNewsletterItems,
  newsletterBodyHtmlContainsBlogSlug,
  newsletterItemsShareBlogIdentity,
  normalizeNewsletterItemUrl,
} from '@/lib/admin/publishing-studio/newsletter-items-raw';

assert.equal(
  normalizeNewsletterItemUrl('https://www.folkets-meninger.no/blogg/skatt/'),
  'https://www.folkets-meninger.no/blogg/skatt',
);

assert.equal(
  newsletterItemsShareBlogIdentity(
    { id: 'blog:1001', url: 'https://www.folkets-meninger.no/blogg/skatt' },
    { id: 'blog:1002', url: 'https://www.folkets-meninger.no/blogg/skatt-2027' },
  ),
  false,
);

assert.equal(
  newsletterItemsShareBlogIdentity(
    { id: 'blog:1001', url: 'https://www.folkets-meninger.no/blogg/skatt/' },
    { id: 'blog:1001', url: 'https://www.folkets-meninger.no/blogg/skatt' },
  ),
  true,
);

assert.equal(
  newsletterItemsShareBlogIdentity(
    { id: 'blog:1001', url: 'https://www.folkets-meninger.no/blogg/skatt' },
    { id: 'blog:1002', url: 'https://www.folkets-meninger.no/blogg/skatt' },
  ),
  true,
);

assert.equal(newsletterBodyHtmlContainsBlogSlug('<a href="/blogg/skatt">x</a>', 'skatt'), true);
assert.equal(newsletterBodyHtmlContainsBlogSlug('<a href="/blogg/skatt-2027">x</a>', 'skatt'), false);

const item = {
  id: 'blog:900010',
  kind: 'blog' as const,
  title: 'Tittel',
  url: 'https://www.folkets-meninger.no/blogg/slug-a',
  teaser: 'Teaser',
  eventDate: null,
};

const rawWithExtra = [
  {
    id: 'blog:older',
    kind: 'blog',
    title: 'Eldre',
    url: 'https://www.folkets-meninger.no/blogg/older',
    customMeta: { editorNote: 'behold' },
  },
];

const merged = mergeRawNewsletterItems(rawWithExtra, item);
assert.equal(merged.added, true);
const rows = merged.items as Array<Record<string, unknown>>;
assert.equal(rows.length, 2);
assert.equal(rows[0]?.customMeta && (rows[0].customMeta as { editorNote: string }).editorNote, 'behold');

const again = mergeRawNewsletterItems(merged.items, item);
assert.equal(again.added, false);

assert.equal(
  blogSlugFromNewsletterItem({
    id: 'blog:900042',
    url: 'https://www.folkets-meninger.no/blogg/min-slug',
  }),
  'min-slug',
);
assert.equal(
  blogSlugFromNewsletterItem({ id: 'blog:900042', url: 'https://example.com/annet' }),
  null,
);

console.log('lib/admin/publishing-studio/newsletter-items-raw.test.ts: ok');