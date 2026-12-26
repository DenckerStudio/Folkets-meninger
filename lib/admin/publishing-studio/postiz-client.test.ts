import assert from 'node:assert/strict';
import { buildPostizCreatePostRequestBody } from '@/lib/admin/publishing-studio/postiz-client';

const publishAt = '2026-12-27T07:00:00.000Z';
const integrationX = 'integration-x-id';
const integrationBluesky = 'integration-bluesky-id';
const content = 'Testinnlegg med lenke';

const draftBody = buildPostizCreatePostRequestBody({
  channel: 'x',
  content,
  publishAtUtc: publishAt,
  integrationId: integrationX,
  type: 'draft',
});

assert.equal(draftBody.type, 'draft');
assert.equal(draftBody.date, publishAt);
const draftPosts = draftBody.posts as Array<Record<string, unknown>>;
assert.equal(draftPosts.length, 1);
assert.equal((draftPosts[0].integration as { id: string }).id, integrationX);
assert.deepStrictEqual(draftPosts[0].settings, { __type: 'x' });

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

console.log('lib/admin/publishing-studio/postiz-client.test.ts ok');