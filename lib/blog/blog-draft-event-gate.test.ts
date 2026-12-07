import assert from 'node:assert/strict';
import {
  BLOG_DRAFT_INFRA_FAILURE_CAP,
  BLOG_DRAFT_INFRA_FAILURE_WINDOW_MS,
  blogDraftBlockedEventKeys,
  countBlogDraftInfraFailuresInWindow,
  isBlogDraftContentFailure,
  isBlogDraftEventKeyBlocked,
  isBlogDraftInfraPostFailure,
} from '@/lib/blog/blog-draft-event-gate';

const KEY = 'sak:200303:votering:28740';
const NOW = Date.parse('2026-12-07T12:00:00.000Z');

assert.equal(
  isBlogDraftInfraPostFailure({
    status: 'post_failed',
    reason: 'infra: HTTP 502: CMS avviste utkastet: relatedSakIds.0.id: invalid',
  }),
  true,
);

assert.equal(
  isBlogDraftContentFailure({
    status: 'post_failed',
    reason: 'HTTP 400: CMS avviste utkastet: relatedSakIds.0.id: invalid',
  }),
  true,
);

assert.equal(isBlogDraftContentFailure({ status: 'dropped', reason: 'checks failed' }), true);

const infraRows = Array.from({ length: BLOG_DRAFT_INFRA_FAILURE_CAP }, (_, index) => ({
  event_key: KEY,
  status: 'post_failed',
  reason: 'infra: HTTP 502: CMS avviste utkastet',
  created_at: new Date(NOW - index * 60_000).toISOString(),
}));

assert.equal(
  countBlogDraftInfraFailuresInWindow(infraRows, KEY, NOW, BLOG_DRAFT_INFRA_FAILURE_WINDOW_MS),
  BLOG_DRAFT_INFRA_FAILURE_CAP,
);
assert.equal(isBlogDraftEventKeyBlocked(infraRows, KEY, NOW), true);

const agedOut = infraRows.map((row, index) => ({
  ...row,
  created_at: new Date(NOW - BLOG_DRAFT_INFRA_FAILURE_WINDOW_MS - 60_000 - index * 60_000).toISOString(),
}));
assert.equal(countBlogDraftInfraFailuresInWindow(agedOut, KEY, NOW), 0);
assert.equal(isBlogDraftEventKeyBlocked(agedOut, KEY, NOW), false);

const twoContentFails = [
  { event_key: KEY, status: 'post_failed', reason: 'HTTP 422: CMS avviste utkastet: slug' },
  { event_key: KEY, status: 'dropped', reason: 'word count' },
];
assert.equal(isBlogDraftEventKeyBlocked(twoContentFails, KEY, NOW), true);

const oneContentFail = [twoContentFails[0]!];
assert.equal(isBlogDraftEventKeyBlocked(oneContentFail, KEY, NOW), false);

assert.deepEqual(blogDraftBlockedEventKeys(infraRows, NOW), [KEY]);

console.log('lib/blog/blog-draft-event-gate.test.ts ok');