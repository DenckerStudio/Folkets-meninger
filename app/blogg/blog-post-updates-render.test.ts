import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { composeBlogPostUpdatesMarkdown } from '@/lib/blog/post-update-display';
import { BLOG_POST_UPDATES_E2E_FIXTURE } from '@/lib/blog/post-update-e2e-fixture';

/**
 * `/blogg/[slug]/page.tsx` henter oppdateringer og sender dem til `BlogPostLiveUpdates`,
 * som bygger markdown via `composeBlogPostUpdatesMarkdown` (samme sti som i produksjon).
 */
const pageSrc = readFileSync(join(process.cwd(), 'app/blogg/[slug]/page.tsx'), 'utf8');
assert.match(pageSrc, /BlogPostLiveUpdates/);
assert.match(pageSrc, /listVisibleBlogPostUpdatesForSlug/);
assert.match(pageSrc, /latestBlogPostUpdateTimestamp/);

const liveUpdatesSrc = readFileSync(
  join(process.cwd(), 'components/blog/blog-post-live-updates.tsx'),
  'utf8',
);
assert.match(liveUpdatesSrc, /composeBlogPostUpdatesMarkdown/);

const markdown = composeBlogPostUpdatesMarkdown(BLOG_POST_UPDATES_E2E_FIXTURE.visible);
assert.ok(markdown.includes('Dette har skjedd siden sist'));
assert.ok(markdown.includes('Nyeste synlige oppdatering'));

console.log('app/blogg/blog-post-updates-render.test.ts: ok');