import assert from 'node:assert/strict';
import {
  blogApprovalNewsletterItemId,
  blogApprovalSomeFingerprint,
  blogApprovalStandaloneNewsletterFingerprint,
  mergeNewsletterBlogItem,
} from '@/lib/admin/blog-approval-channel-drafts-pure';
import { normalizeLongUrlForShlinkMatch, findShlinkShortUrlByLongUrl } from '@/lib/admin/shlink/find-short-url-by-long';

assert.equal(blogApprovalSomeFingerprint('min-slug', 'x'), 'blog:min-slug:x');
assert.equal(blogApprovalSomeFingerprint('min-slug', 'bluesky'), 'blog:min-slug:bluesky');
assert.equal(blogApprovalSomeFingerprint('min-slug', 'x'), blogApprovalSomeFingerprint('min-slug', 'x'));

assert.equal(blogApprovalNewsletterItemId('foo-bar'), 'blog:foo-bar');

assert.equal(
  blogApprovalStandaloneNewsletterFingerprint('post-1'),
  'blog_approval_newsletter:post-1',
);

const baseItem = {
  id: 'blog:slug-a',
  kind: 'blog' as const,
  title: 'Tittel',
  url: 'https://www.folkets-meninger.no/blogg/slug-a',
  teaser: null,
  eventDate: null,
};

const mergedOnce = mergeNewsletterBlogItem([], baseItem);
assert.equal(mergedOnce.added, true);
assert.equal(mergedOnce.items.length, 1);

const mergedTwice = mergeNewsletterBlogItem(mergedOnce.items, baseItem);
assert.equal(mergedTwice.added, false);
assert.equal(mergedTwice.items.length, 1);

const normalizedTrailing = normalizeLongUrlForShlinkMatch('https://www.folkets-meninger.no/blogg/x/');
const found = findShlinkShortUrlByLongUrl(
  [
    {
      shortCode: 'abc',
      shortUrl: 'https://l.test/abc',
      longUrl: 'https://www.folkets-meninger.no/blogg/x',
      dateCreated: null,
      tags: [],
      visitCount: 0,
    },
  ],
  normalizedTrailing,
);
assert.ok(found);

console.log('lib/admin/blog-approval-channel-drafts.test.ts: ok');