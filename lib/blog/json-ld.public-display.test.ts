import assert from 'node:assert/strict';
import { blogArticleJsonLd } from '@/lib/blog/json-ld';
import type { BlogPostPublic } from '@/lib/blog/types';

const basePost: BlogPostPublic = {
  slug: 'test',
  title: 'Tittel (gpt-oss)',
  excerpt: 'Ingress med gemma4 og (qwen3.5) i parentes.',
  body_md: '',
  tags: [],
  related_sak_ids: [],
  related_horing_ids: [],
  published_at: '2026-01-01T00:00:00.000Z',
  updated_at: null,
  category_slug: null,
  category_name: null,
  featured: false,
  hero_image_url: null,
  reading_time_minutes: 1,
  authors: [],
  ai_assisted: true,
  seo_title: null,
  seo_description: null,
  author_label: 'Folkets Meninger',
  sources: [],
  argument_map: null,
};

const jsonLd = blogArticleJsonLd(basePost);
const description = String(jsonLd.description);
const headline = String(jsonLd.headline);

assert.doesNotMatch(description, /gpt-oss|gemma4|qwen/i);
assert.doesNotMatch(headline, /gpt-oss|\(/);
assert.doesNotMatch(JSON.stringify(jsonLd), /model_family|modelFamily/i);

console.log('lib/blog/json-ld.public-display.test.ts: ok');