import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  applyBlogDraftPayloadVerdict,
  rescheduleBlogDraftPublishedAtOnly,
  scheduleBlogDraftPayload,
  type BlogDraftPayloadVerdictDeps,
} from '@/lib/admin/blog-draft-payload-verdict';
import type { PayloadPost } from '@/lib/cms/types';
import type { PayloadGetPostResult } from '@/lib/cms/payload-get-post';
import type { PayloadPatchPostResult } from '@/lib/cms/payload-update';

const submitSrc = readFileSync(
  join(process.cwd(), 'lib/content-feedback/submit-admin-feedback.ts'),
  'utf8',
);
assert.match(submitSrc, /applyBlogDraftPayloadVerdict/);
assert.match(submitSrc, /revalidateBlogPublicCaches/);

function draftPost(overrides: Partial<PayloadPost> = {}): PayloadPost {
  return {
    id: '42',
    slug: 'test-innlegg',
    title: 'Test',
    excerpt: 'Ingress',
    bodyMarkdown: 'Brødtekst',
    _status: 'draft',
    review: { state: 'til_vurdering' },
    ...overrides,
  };
}

function depsWithPost(
  post: PayloadPost,
  patchImpl?: (id: string, body: Record<string, unknown>) => PayloadPatchPostResult,
): BlogDraftPayloadVerdictDeps {
  const getPost = async (_id: string, options?: { draft?: boolean }): Promise<PayloadGetPostResult> => {
    if (options?.draft === false && post._status === 'published') {
      return { ok: true, doc: post };
    }
    return { ok: true, doc: post };
  };
  const patchPost = async (
    id: string,
    body: Record<string, unknown>,
  ): Promise<PayloadPatchPostResult> => {
    if (patchImpl) return patchImpl(id, body);
    return {
      ok: true,
      id,
      doc: {
        ...post,
        ...body,
        slug: post.slug,
        review:
          body.review && typeof body.review === 'object'
            ? (body.review as PayloadPost['review'])
            : post.review,
        _status:
          typeof body._status === 'string'
            ? (body._status as PayloadPost['_status'])
            : post._status,
      },
    };
  };
  return { getPost, patchPost, editorKey: 'test-editor-key' };
}

void (async () => {
  const published = await applyBlogDraftPayloadVerdict(
    '42',
    'approve',
    depsWithPost(draftPost({ _status: 'published', review: { state: 'godkjent' } })),
  );
  assert.equal(published.ok, true);
  if (published.ok) {
    assert.equal(published.idempotent, true);
    assert.equal(published.slug, 'test-innlegg');
  }

  let patchCalls = 0;
  const approveFresh = await applyBlogDraftPayloadVerdict(
    '42',
    'approve',
    depsWithPost(draftPost(), (id, body) => {
      patchCalls += 1;
      assert.equal(id, '42');
      assert.equal(body._status, 'published');
      assert.deepEqual(body.review, { state: 'godkjent' });
      assert.deepEqual(body.social, { blueskyText: 'Ingress' });
      return { ok: true, id, doc: draftPost({ _status: 'published', review: { state: 'godkjent' } }) };
    }),
  );
  assert.equal(approveFresh.ok, true);
  assert.equal(patchCalls, 1);

  let rejectBody: Record<string, unknown> | null = null;
  const rejectDraft = await applyBlogDraftPayloadVerdict(
    '42',
    'reject',
    depsWithPost(draftPost(), (_id, body) => {
      rejectBody = body;
      return { ok: true, id: '42', doc: draftPost({ review: { state: 'avvist' } }) };
    }),
  );
  assert.equal(rejectDraft.ok, true);
  assert.deepEqual(rejectBody, { review: { state: 'avvist' } });

  const rejectPublished = await applyBlogDraftPayloadVerdict(
    '42',
    'reject',
    depsWithPost(
      draftPost({ _status: 'published', review: { state: 'godkjent' } }),
      (_id, body) => {
        rejectBody = body;
        return { ok: true, id: '42', doc: draftPost({ _status: 'draft', review: { state: 'avvist' } }) };
      },
    ),
  );
  assert.equal(rejectPublished.ok, true);
  assert.deepEqual(rejectBody, { review: { state: 'avvist' }, _status: 'draft' });

  const notFound = await applyBlogDraftPayloadVerdict('99', 'approve', {
    editorKey: 'key',
    getPost: async () => ({
      ok: false,
      status: 404,
      error: 'Fant ikke bloggutkastet i Payload.',
      notFound: true,
    }),
    patchPost: async () => ({ ok: false, status: 500, error: 'should not patch' }),
  });
  assert.equal(notFound.ok, false);
  if (!notFound.ok) {
    assert.equal(notFound.status, 404);
    assert.match(notFound.error, /Fant ikke bloggutkastet/);
  }

  const patchFail = await applyBlogDraftPayloadVerdict(
    '42',
    'approve',
    depsWithPost(draftPost(), () => ({ ok: false, status: 502, error: 'CMS returnerte HTTP 403' })),
  );
  assert.equal(patchFail.ok, false);
  if (!patchFail.ok) {
    assert.match(patchFail.error, /Blogg-CMS avviste/);
  }

  let milestonePatch: Record<string, unknown> | null = null;
  const milestoneOff = await applyBlogDraftPayloadVerdict(
    '42',
    'approve',
    depsWithPost(
      draftPost({
        sourceEvent: 'milestone:test',
        social: { blueskyText: '' },
      }),
      (_id, body) => {
        milestonePatch = body;
        return {
          ok: true,
          id: '42',
          doc: draftPost({ _status: 'published', review: { state: 'godkjent' } }),
        };
      },
    ),
    { shareOnBluesky: false },
  );
  assert.equal(milestoneOff.ok, true);
  assert.ok(milestonePatch);
  assert.deepEqual((milestonePatch as Record<string, unknown>).social, {
    blueskyText: '',
  });

  const scheduleFuture = await scheduleBlogDraftPayload(
  'post-1',
  '2030-01-15T07:00:00.000Z',
  depsWithPost(draftPost({ _status: 'draft', review: { state: 'til_vurdering' } })),
);
assert.equal(scheduleFuture.ok, true);

let reschedulePatch: Record<string, unknown> | null = null;
const rescheduleDeps = depsWithPost(
  draftPost({ _status: 'draft', review: { state: 'ny' }, publishedAt: '2030-01-10T06:00:00.000Z' }),
  (_id, body) => {
    reschedulePatch = body;
    return {
      ok: true,
      id: 'post-1',
      doc: draftPost({
        _status: 'draft',
        review: { state: 'ny' },
        publishedAt: (body as { publishedAt?: string }).publishedAt,
      }),
    };
  },
);
const reschedule = await rescheduleBlogDraftPublishedAtOnly(
  'post-1',
  '2030-02-01T06:00:00.000Z',
  rescheduleDeps,
);
assert.equal(reschedule.ok, true);
assert.ok(reschedulePatch);
assert.deepEqual((reschedulePatch as { review?: { state?: string } }).review, { state: 'ny' });

const reschedulePast = await rescheduleBlogDraftPublishedAtOnly(
  'post-1',
  '2020-01-01T06:00:00.000Z',
  rescheduleDeps,
);
assert.equal(reschedulePast.ok, false);
if (!reschedulePast.ok) {
  assert.equal(reschedulePast.status, 400);
  assert.match(reschedulePast.error, /fremtiden/);
}

console.log('lib/admin/blog-draft-payload-verdict.test.ts ok');
})();