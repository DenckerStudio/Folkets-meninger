import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mapAboutBlogPendingDraft } from '@/lib/blog/about-blog-pending';
import { ABOUT_BLOG_CATEGORY_SLUG } from '@/lib/blog/about-blog';
import type { PayloadPost } from '@/lib/cms/types';

const pendingSrc = readFileSync(join(process.cwd(), 'lib/blog/about-blog-pending.ts'), 'utf8');
assert.match(pendingSrc, /ABOUT_BLOG_CATEGORY_SLUG/);
assert.equal(ABOUT_BLOG_CATEGORY_SLUG, 'om-folkets-meninger');
assert.match(pendingSrc, /where\[_status\]\[equals\]/);
assert.match(pendingSrc, /'draft'/);
assert.match(pendingSrc, /where\[category\]\[equals\]/);
assert.match(pendingSrc, /where\[review\.state\]\[in\]/);

const mapped = mapAboutBlogPendingDraft({
  id: '1',
  slug: 'om-oss',
  title: 'Om oss',
  excerpt: 'Ingress',
  _status: 'draft',
  review: { state: 'ny' },
  updatedAt: '2026-01-01',
} as PayloadPost);

assert.equal(mapped.id, '1');
assert.equal(mapped.slug, 'om-oss');
assert.equal(mapped.reviewState, 'ny');

console.log('lib/blog/about-blog-pending.test.ts ok');