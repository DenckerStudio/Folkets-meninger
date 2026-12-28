import assert from 'node:assert/strict';
import {
  composeBlogPostUpdatesMarkdown,
  formatBlogPostUpdateHeading,
} from '@/lib/blog/post-update-display';
import { BLOG_POST_UPDATE_HEADING } from '@/lib/blog/post-update-constants';

assert.ok(formatBlogPostUpdateHeading('2026-12-20').includes(BLOG_POST_UPDATE_HEADING));

const composed = composeBlogPostUpdatesMarkdown([
  {
    updateDate: '2026-12-20',
    publishedAt: '2026-12-20T10:00:00.000Z',
    bodyMarkdown: 'Nyeste tekst.',
    sources: [{ label: 'Stortinget', url: 'https://www.stortinget.no/' }],
  },
  {
    updateDate: '2026-12-10',
    publishedAt: '2026-12-10T10:00:00.000Z',
    bodyMarkdown: 'Eldre tekst.',
    sources: [],
  },
]);

assert.ok(composed.indexOf('Nyeste tekst') < composed.indexOf('Eldre tekst'));
assert.ok(composed.includes('#### Kilder'));
assert.ok(composed.includes('[Stortinget](https://www.stortinget.no/)'));

console.log('post-update-display.test.ts: ok');