import assert from 'node:assert/strict';
import { applyBlogPostUpdateFromOps, listPublishedBlogPostsForOps } from '@/lib/blog/post-update-service';
import type { PayloadPost } from '@/lib/cms/types';

const post = {
  id: 1,
  slug: 'test-innlegg',
  title: 'Test',
  bodyMarkdown: 'x',
  publishedAt: '2026-10-01T08:00:00.000Z',
  relatedSakIds: ['103102'],
  relatedHoringIds: [],
  sources: [],
} as unknown as PayloadPost;

const baseInput = {
  slug: 'test-innlegg',
  eventId: 'evt-1',
  updateDate: '2026-12-20',
  bodyMarkdown:
    'Stortinget vedtok 2026-12-20 med 45 mot 32 stemmer i votering 88441 på sak 103102 ifølge offentlig votering.',
  sources: [{ label: 'Stortinget', url: 'https://www.stortinget.no/' }],
  sourceCorpus: 'sak 103102 votering 88441 45 32 2026-12-20',
  eventReference: {
    provider: 'stortinget' as const,
    kind: 'votering' as const,
    sak_id: '103102',
    votering_id: '88441',
  },
  voteVerification: { position: 'for' as const, alternativeProposalChecked: true },
  missingCounterpart: null,
  bothSidesCovered: null,
};

void (async () => {
  const rejected = await applyBlogPostUpdateFromOps(baseInput, {
    loadPublishedPost: async () => post,
    verify: async () => ({
      ok: false,
      certainty: 'mismatch',
      reason: 'Teksten samsvarer ikke med voteringen.',
    }),
    cmsUpsert: async () => {
      throw new Error('CMS skulle ikke kalles');
    },
  });
  assert.equal(rejected.ok, false);
  if (!rejected.ok) assert.equal(rejected.status, 422);

  let upsertCalls = 0;
  const draft = await applyBlogPostUpdateFromOps(baseInput, {
    loadPublishedPost: async () => post,
    verify: async () => ({
      ok: true,
      evidence: {
        provider: 'stortinget',
        kind: 'votering',
        matched: { sak_id: '103102', votering_id: '88441' },
        notes: [],
        eventOccurredAt: '2026-12-20T11:00:00.000Z',
        eventDateOslo: '2026-12-20',
        authoritativeCorpus: 'sak 103102 votering 88441 antall_for 45 antall_mot 32',
      },
    }),
    cmsUpsert: async () => {
      upsertCalls += 1;
      return {
        ok: true,
        created: true,
        skippedHidden: false,
        id: '9',
        eventKey: '1::evt-1',
        publish: false,
        visibility: 'visible',
        slug: 'test-innlegg',
      };
    },
  });
  assert.equal(draft.ok, true);
  if (draft.ok) assert.equal(draft.published, false);
  assert.equal(upsertCalls, 1);

  // Reader payloads omit sourceEvent. Both ops flows recover it over signed transport.
  process.env.CMS_URL = 'https://cms.example.test';
  process.env.CMS_API_KEY = crypto.randomUUID();
  process.env.REVALIDATE_SECRET = crypto.randomUUID();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const path = new URL(String(url)).pathname;
    if (path === '/api/posts') return Response.json({ docs: [post] });
    assert.equal(path, '/api/blog-ops/post-updates/list');
    assert.ok(new Headers(options?.headers).has('x-fm-signature'));
    return Response.json({ docs: [], sourceEvents: { '1': 'fixture' } });
  };
  try {
    const result = await listPublishedBlogPostsForOps({ page: 1, limit: 10 });
    assert.ok(result.ok);
    assert.equal(result.posts[0].sourceEvent, 'fixture');
    const checked = await applyBlogPostUpdateFromOps(baseInput, {
      verify: async ({ post }) => {
        assert.equal(post.sourceEvent, 'fixture');
        return { ok: false, certainty: 'mismatch', reason: 'Test' };
      },
    });
    assert.ok(!checked.ok);
    assert.equal(checked.status, 422);
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log('post-update-service.test.ts: ok');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});