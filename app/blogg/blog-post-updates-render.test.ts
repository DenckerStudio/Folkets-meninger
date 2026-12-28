import assert from 'node:assert/strict';
import { composeBlogPostUpdatesMarkdown } from '@/lib/blog/post-update-display';
import { BLOG_POST_UPDATES_E2E_FIXTURE } from '@/lib/blog/post-update-e2e-fixture';

/**
 * Speiler rendringen på `/blogg/[slug]` (`BlogPostLiveUpdates` → `composeBlogPostUpdatesMarkdown`).
 */
const markdown = composeBlogPostUpdatesMarkdown(BLOG_POST_UPDATES_E2E_FIXTURE.visible);
assert.ok(markdown.includes('Dette har skjedd siden sist'));
assert.ok(markdown.includes('Nyeste synlige oppdatering'));

console.log('app/blogg/blog-post-updates-render.test.ts: ok');