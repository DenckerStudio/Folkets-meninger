import assert from 'node:assert/strict';
import { previewPostizThreadPayload } from '@/lib/admin/publishing-studio/publish-jobs';

const payload = previewPostizThreadPayload(
  {
    channel: 'bluesky',
    draftId: 'test',
    bodyText: 'Del én.',
    threadParts: [
      { partIndex: 0, bodyText: 'Del én med innhold om saken.' },
      { partIndex: 1, bodyText: 'Del to med frist 7. januar 2027.' },
    ],
    linkUrl: 'https://lenke.folkets-meninger.no/x',
    hashtags: ['#FolketsMeninger'],
  },
  'integration-bluesky',
  '2026-12-29T08:00:00.000Z',
  'schedule',
);

const posts = payload.posts as Array<{ value: Array<{ content: string }> }>;
assert.equal(posts.length, 1);
assert.equal(posts[0]?.value.length, 2);

console.log('lib/admin/publishing-studio/publish-jobs.test.ts: ok');