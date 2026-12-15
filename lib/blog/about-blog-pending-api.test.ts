import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  handleAboutBlogPendingAction,
  handleAboutBlogPendingList,
} from '@/lib/blog/about-blog-pending-api';
import type { AboutBlogPendingDraft } from '@/lib/blog/about-blog-pending';

const draftRow: AboutBlogPendingDraft = {
  id: '7',
  slug: 'hvorfor-folkets-meninger',
  title: 'Hvorfor Folkets Meninger',
  excerpt: 'Kort ingress',
  sourceEvent: 'milestone:q1',
  isMilestone: true,
  reviewState: 'til_vurdering',
  updatedAt: '2026-12-01T10:00:00.000Z',
  payloadAdminUrl: 'https://cms.example.test/admin/collections/posts/7',
};

function patch(body: unknown): Request {
  return new Request('http://localhost/api/admin/blog/about-pending', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function testList() {
  const listed = await handleAboutBlogPendingList({
    requireAdmin: async () => ({ ok: true, userId: 'admin-1' }),
  });
  assert.equal(listed.status, 200);
  assert.ok(Array.isArray(listed.body.drafts));
}

async function testPublish() {
  let verdict: string | null = null;
  let revalidated: string | null = null;
  const result = await handleAboutBlogPendingAction(
    patch({ id: '7', action: 'publish', share_on_bluesky: false }),
    {
    requireAdmin: async () => ({ ok: true, userId: 'admin-1' }),
    applyVerdict: async (_id, v, _deps, approveOptions) => {
      verdict = v;
      assert.equal(approveOptions?.shareOnBluesky, false);
      return { ok: true, slug: draftRow.slug, idempotent: false };
    },
    revalidate: (slug) => {
      revalidated = slug;
    },
    },
  );
  assert.equal(result.status, 200);
  assert.equal(verdict, 'approve');
  assert.equal(revalidated, draftRow.slug);
}

async function testDiscard() {
  let verdict: string | null = null;
  const result = await handleAboutBlogPendingAction(patch({ id: '7', action: 'discard' }), {
    requireAdmin: async () => ({ ok: true, userId: 'admin-1' }),
    applyVerdict: async (_id, v) => {
      verdict = v;
      return { ok: true, slug: draftRow.slug, idempotent: false };
    },
    revalidate: () => undefined,
  });
  assert.equal(result.status, 200);
  assert.equal(verdict, 'reject');
}

const routeSrc = readFileSync(
  join(process.cwd(), 'apps/admin/app/api/admin/blog/about-pending/route.ts'),
  'utf8',
);
assert.match(routeSrc, /handleAboutBlogPendingList/);
assert.match(routeSrc, /handleAboutBlogPendingAction/);

const panelSrc = readFileSync(
  join(process.cwd(), 'components/admin/about-blog-pending-panel.tsx'),
  'utf8',
);
assert.match(panelSrc, /Publiser/);
assert.match(panelSrc, /Forkast/);
assert.match(panelSrc, /Del på Bluesky/);
assert.doesNotMatch(panelSrc, /Lag utkast/);
assert.doesNotMatch(panelSrc, /Tekstgenerering/);

void (async () => {
  await testList();
  await testPublish();
  await testDiscard();
  console.log('lib/blog/about-blog-pending-api.test.ts ok');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});