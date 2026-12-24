import assert from 'node:assert/strict';
import { buildBlogRssFeed } from '@/lib/blog/rss';

const ORIGINAL_APP_URL = process.env.NEXT_PUBLIC_APP_URL;
process.env.NEXT_PUBLIC_APP_URL = 'https://www.folkets-meninger.no';

try {
  const xml = buildBlogRssFeed([
    {
      slug: 'test',
      title: 'Tittel',
      excerpt: 'Utdrag',
      body_md: '',
      tags: [],
      related_sak_ids: [],
      related_horing_ids: [],
      published_at: '2026-12-01T10:00:00.000Z',
      updated_at: '2026-12-01T10:00:00.000Z',
      category_slug: null,
      category_name: null,
      featured: false,
      hero_image_url: null,
      reading_time_minutes: 3,
      authors: [],
      ai_assisted: false,
      seo_title: null,
      seo_description: null,
      author_label: 'Redaksjonen',
      sources: [],
      argument_map: null,
    },
  ]);
  assert.match(xml, /<\?xml-stylesheet type="text\/xsl" href="\/rss\.xsl"\?>/);
  assert.match(xml, /Folkets Meninger — Blogg/);
} finally {
  if (ORIGINAL_APP_URL === undefined) {
    delete process.env.NEXT_PUBLIC_APP_URL;
  } else {
    process.env.NEXT_PUBLIC_APP_URL = ORIGINAL_APP_URL;
  }
}