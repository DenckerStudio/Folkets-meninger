import assert from 'node:assert/strict';
import {
  buildPostizCreatePostRequestBody,
  buildPostizIntegrationSettings,
  extractPostizCreatePostId,
} from '@/lib/admin/publishing-studio/postiz-client';

const publishAt = '2026-12-27T07:00:00.000Z';
const integrationX = 'integration-x-id';
const integrationBluesky = 'integration-bluesky-id';
const content = 'Testinnlegg med lenke';

assert.deepStrictEqual(buildPostizIntegrationSettings('x'), {
  __type: 'x',
  who_can_reply_post: 'everyone',
  community: '',
  made_with_ai: false,
  paid_partnership: false,
});
assert.deepStrictEqual(buildPostizIntegrationSettings('bluesky'), { __type: 'bluesky' });

const draftBody = buildPostizCreatePostRequestBody({
  channel: 'x',
  content,
  publishAtUtc: publishAt,
  integrationId: integrationX,
  type: 'draft',
});

assert.equal(draftBody.type, 'draft');
assert.equal(draftBody.date, publishAt);
assert.equal(draftBody.shortLink, false);
assert.deepStrictEqual(draftBody.tags, []);
const draftPosts = draftBody.posts as Array<Record<string, unknown>>;
assert.equal(draftPosts.length, 1);
assert.equal((draftPosts[0].integration as { id: string }).id, integrationX);
assert.deepStrictEqual(draftPosts[0].settings, buildPostizIntegrationSettings('x'));

const threadBody = buildPostizCreatePostRequestBody({
  channel: 'x',
  content: 'Del 1',
  contentParts: ['Del 1', 'Del 2 med mer fakta.'],
  publishAtUtc: publishAt,
  integrationId: integrationX,
  type: 'draft',
});
const threadPosts = threadBody.posts as Array<{ value: Array<{ content: string }> }>;
assert.equal(threadPosts[0]?.value.length, 2);

const scheduleBody = buildPostizCreatePostRequestBody({
  channel: 'bluesky',
  content,
  publishAtUtc: publishAt,
  integrationId: integrationBluesky,
  type: 'schedule',
});

assert.equal(scheduleBody.type, 'schedule');
assert.deepStrictEqual(
  (scheduleBody.posts as Array<Record<string, unknown>>)[0].settings,
  { __type: 'bluesky' },
);

assert.equal(
  extractPostizCreatePostId([{ postId: 'post-123', integration: 'int-1' }]),
  'post-123',
);
assert.equal(extractPostizCreatePostId({ id: 'legacy-id' }), 'legacy-id');
assert.equal(extractPostizCreatePostId({ post_id: 'snake-id' }), 'snake-id');
assert.equal(extractPostizCreatePostId([]), null);

console.log('lib/admin/publishing-studio/postiz-client.test.ts ok');