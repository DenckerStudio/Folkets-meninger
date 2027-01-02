import assert from 'node:assert/strict';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BlogCategoryChips } from './blog-category-chips';
import { BlogFeaturedHero } from './blog-featured-hero';
import { BlogPostSources } from './blog-post-sources';
import type { BlogPostPublic } from '@/lib/blog/types';

Object.assign(globalThis, { React });
const categories = renderToStaticMarkup(createElement(BlogCategoryChips, {
  categories: [{ name: 'Syntetisk tema', slug: 'syntetisk-tema', order: 1 }],
  activeSlug: 'syntetisk-tema',
}));
assert.match(categories, /href="\/blogg"/);
assert.match(categories, /href="\/blogg\/tema\/syntetisk-tema"/);
assert.match(categories, /aria-current="page"/);
assert.match(categories, /border-brand text-brand/);
const post: BlogPostPublic = {
  slug: 'syntetisk-artikkel', title: 'Syntetisk artikkel', excerpt: 'Eksempel på ingress', body_md: '',
  tags: [], related_sak_ids: [], related_horing_ids: [], published_at: '2027-01-01T00:00:00Z',
  updated_at: null, category_slug: 'syntetisk-tema', category_name: 'Syntetisk tema', featured: true,
  hero_image_url: null, reading_time_minutes: 3, authors: [], ai_assisted: false, seo_title: null,
  seo_description: null, author_label: 'Syntetisk redaksjon', sources: [], argument_map: null,
};
const featured = renderToStaticMarkup(createElement(BlogFeaturedHero, { post }));
assert.match(featured, /href="\/blogg\/syntetisk-artikkel"/);
assert.match(featured, /bg-card/);
assert.match(featured, /text-foreground/);
const sources = renderToStaticMarkup(createElement(BlogPostSources, { sources: [
  { index: 1, title: 'Syntetisk kilde', publisher: 'Eksempel', url: 'https://example.invalid/kilde', publishedAt: null },
] }));
assert.match(sources, /href="https:\/\/example.invalid\/kilde"/);
assert.match(sources, /id="blog-source-1"/);
assert.match(sources, /bg-card/);
console.log('blog-dashboard-presentation.test.tsx: ok');
