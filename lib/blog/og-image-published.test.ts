import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { formatBlogDate } from '@/lib/blog/format';

const src = readFileSync(join(process.cwd(), 'lib/blog/og-image.tsx'), 'utf8');

assert.match(src, /formatBlogDate\(publishedAt\)/, 'blog OG renderer formats publication date');

const label = formatBlogDate('2026-03-15T10:00:00.000Z');
assert.ok(label.length > 4, 'formatBlogDate returns a non-empty label');

console.log('lib/blog/og-image-published.test.ts: ok');