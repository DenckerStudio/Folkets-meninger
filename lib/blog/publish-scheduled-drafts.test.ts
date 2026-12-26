import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BLOG_DRAFT_EDIT_NOT_CONFIGURED_MESSAGE } from '@/lib/admin/blog-draft-edit-fields';
import { getCmsEditorKey } from '@/lib/cms/payload-client';
import type { PayloadListResponse, PayloadPost } from '@/lib/cms/types';
import type { PayloadPatchPostResult } from '@/lib/cms/payload-update';
import {
  filterDueScheduledBlogDrafts,
  isDueScheduledBlogDraft,
  publishScheduledBlogDrafts,
  type PublishScheduledBlogDraftsDeps,
  type PublishScheduledBlogDraftsResult,
} from '@/lib/blog/publish-scheduled-drafts';

const nowMs = Date.parse('2026-06-18T12:00:00.000Z');

function listResponse<T>(docs: T[]): PayloadListResponse<T> {
  return {
    docs,
    totalDocs: docs.length,
    limit: 50,
    totalPages: 1,
    page: 1,
    pagingCounter: 1,
    hasPrevPage: false,
    hasNextPage: false,
    prevPage: null,
    nextPage: null,
  };
}

function draftPost(overrides: Partial<PayloadPost> = {}): PayloadPost {
  return {
    id: '1',
    slug: 'a',
    title: 'A',
    excerpt: 'x',
    _status: 'draft',
    review: { state: 'godkjent' },
    publishedAt: '2026-06-18T08:00:00.000Z',
    updatedAt: '2026-06-17T10:00:00.000Z',
    ...overrides,
  } as PayloadPost;
}

const due = draftPost();

const future = draftPost({
  id: '2',
  publishedAt: '2026-06-19T08:00:00.000Z',
});

const wrongState = draftPost({
  id: '3',
  review: { state: 'til_vurdering' },
});

const tooOld = draftPost({
  id: '4',
  publishedAt: '2026-06-15T08:00:00.000Z',
});

const republishedDraft = draftPost({
  id: '5',
  publishedAt: '2026-06-01T08:00:00.000Z',
  updatedAt: '2026-06-18T08:00:00.000Z',
});

const filtered = filterDueScheduledBlogDrafts(
  [due, future, wrongState, tooOld, republishedDraft],
  nowMs,
);
assert.deepEqual(filtered.map((row) => String(row.id)), ['1']);

assert.equal(isDueScheduledBlogDraft(due, nowMs), true);
assert.equal(isDueScheduledBlogDraft(tooOld, nowMs), false);
assert.equal(isDueScheduledBlogDraft(republishedDraft, nowMs), false);

const moduleSrc = readFileSync(
  join(process.cwd(), 'lib/blog/publish-scheduled-drafts.ts'),
  'utf8',
);
assert.match(moduleSrc, /getCmsEditorKey/);
assert.doesNotMatch(moduleSrc, /getCmsAgentKey/);

const routeSrc = readFileSync(
  join(process.cwd(), 'app/api/ops/blog/publish-scheduled/route.ts'),
  'utf8',
);
assert.match(routeSrc, /publishScheduledBlogDrafts/);
assert.match(routeSrc, /verifyOpsSecret/);
assert.match(routeSrc, /BLOG_DRAFT_EDIT_NOT_CONFIGURED_MESSAGE/);

const envSnapshot = {
  CMS_EDITOR_API_KEY: process.env.CMS_EDITOR_API_KEY,
  CMS_API_KEY: process.env.CMS_API_KEY,
};

function restoreEnv() {
  if (envSnapshot.CMS_EDITOR_API_KEY === undefined) delete process.env.CMS_EDITOR_API_KEY;
  else process.env.CMS_EDITOR_API_KEY = envSnapshot.CMS_EDITOR_API_KEY;
  if (envSnapshot.CMS_API_KEY === undefined) delete process.env.CMS_API_KEY;
  else process.env.CMS_API_KEY = envSnapshot.CMS_API_KEY;
}

void (async () => {
  delete process.env.CMS_EDITOR_API_KEY;
  delete process.env.CMS_API_KEY;

  await assert.rejects(
    () => publishScheduledBlogDrafts(),
    (error: unknown) =>
      error instanceof Error && error.message === BLOG_DRAFT_EDIT_NOT_CONFIGURED_MESSAGE,
  );

  process.env.CMS_EDITOR_API_KEY = 'editor-scheduled-key';
  assert.equal(getCmsEditorKey(), 'editor-scheduled-key');

  let fetchEditorKey: string | undefined;
  let patchEditorKey: string | undefined;
  let patchBody: Record<string, unknown> | undefined;

  const scheduled = draftPost({ id: '99' });

  const deps: PublishScheduledBlogDraftsDeps = {
    editorKey: 'editor-scheduled-key',
    fetchList: (async (_collection, _query, options) => {
      fetchEditorKey = options?.apiKey;
      return listResponse([scheduled]);
    }) as PublishScheduledBlogDraftsDeps['fetchList'],
    patchPost: async (
      id: string,
      body: Record<string, unknown>,
      apiKey?: string | null,
    ): Promise<PayloadPatchPostResult> => {
      patchEditorKey = apiKey ?? undefined;
      patchBody = body;
      return {
        ok: true,
        id,
        doc: {
          ...scheduled,
          _status: 'published',
          review: { state: 'godkjent' },
        },
      };
    },
  };

  const published = await publishScheduledBlogDrafts({ nowMs, deps });
  assert.equal(published.publishedCount, 1);
  assert.deepEqual(published.publishedIds, ['99']);
  assert.deepEqual(published.skippedIds, []);
  assert.equal(fetchEditorKey, 'editor-scheduled-key');
  assert.equal(patchEditorKey, 'editor-scheduled-key');
  assert.deepEqual(patchBody, { _status: 'published', review: { state: 'godkjent' } });

  const fakeOkDraft: PublishScheduledBlogDraftsDeps = {
    ...deps,
    fetchList: (async () =>
      listResponse([draftPost({ id: '55' })])) as PublishScheduledBlogDraftsDeps['fetchList'],
    patchPost: async (id) => ({
      ok: true,
      id,
      doc: draftPost({ id, _status: 'draft', review: { state: 'ny' } }),
    }),
  };

  const skippedFake = await publishScheduledBlogDrafts({ nowMs, deps: fakeOkDraft });
  assert.deepEqual(skippedFake.publishedIds, []);
  assert.deepEqual(skippedFake.skippedIds, ['55']);

  restoreEnv();
  void ({} as PublishScheduledBlogDraftsResult);
  console.log('lib/blog/publish-scheduled-drafts.test.ts: ok');
})().catch((error) => {
  restoreEnv();
  console.error(error);
  process.exit(1);
});