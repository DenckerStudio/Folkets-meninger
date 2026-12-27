import assert from 'node:assert/strict';
import {
  composeBlogPostUpdatesMarkdown,
  formatBlogPostUpdateHeading,
} from '@/lib/blog/post-update-display';
import { BLOG_POST_UPDATE_HEADING } from '@/lib/blog/post-update-constants';

assert.ok(formatBlogPostUpdateHeading('2026-12-20').includes(BLOG_POST_UPDATE_HEADING));

const composed = composeBlogPostUpdatesMarkdown([
  { updateDate: '2026-12-01', bodyMarkdown: 'Eldre', publishedAt: '2026-12-01' },
  { updateDate: '2026-12-20', bodyMarkdown: 'Nyeste', publishedAt: '2026-12-20' },
]);

const nyesteIdx = composed.indexOf('Nyeste');
const eldreIdx = composed.indexOf('Eldre');
assert.ok(nyesteIdx >= 0 && eldreIdx >= 0);
assert.ok(nyesteIdx < eldreIdx, 'nyeste oppdatering skal stå øverst');

console.log('post-update-display.test.ts: ok');