import assert from 'node:assert/strict';
import {
  blogComposePendingTimeoutMs,
  mergeBlogComposeReceipt,
  resolveBlogIngestComposeDisposition,
  someDraftAllowsBlogBackgroundCompose,
  someDraftAllowsQualityRefreshThreadRegen,
  someDraftProtectedFromAutoThreadOverwrite,
  someDraftQualityRefreshShouldSkipEntirely,
} from '@/lib/admin/publishing-studio/some-motor/some-draft-auto-guard';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';

function draftRow(partial: Partial<SomeDraftRow>): SomeDraftRow {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    channel: 'x',
    workflowStatus: 'draft',
    bodyText: 'Tekst',
    linkUrl: null,
    hashtags: [],
    relatedKind: 'blog',
    relatedId: 'slug',
    relatedTitle: 'Tittel',
    scheduledAt: null,
    postizDraftRef: null,
    generationFingerprint: 'blog:slug:x',
    autoSourceKind: 'blog',
    internalFactReceipt: {},
    caseKey: null,
    threadParts: [],
    qualityGate: { ok: false, reasons: [] },
    updatedAt: '2026-01-01T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...partial,
  };
}

assert.equal(resolveBlogIngestComposeDisposition({}), 'duplicate');
assert.equal(resolveBlogIngestComposeDisposition({ blogComposeStatus: 'ready' }), 'duplicate');
assert.equal(resolveBlogIngestComposeDisposition({ blogComposeStatus: 'pending' }), 'composing');
assert.equal(resolveBlogIngestComposeDisposition({ blogComposeStatus: 'failed' }), 'retry');

assert.equal(someDraftProtectedFromAutoThreadOverwrite(draftRow({ workflowStatus: 'godkjent' })), true);
assert.equal(someDraftProtectedFromAutoThreadOverwrite(draftRow({ workflowStatus: 'avvist' })), true);
assert.equal(
  someDraftProtectedFromAutoThreadOverwrite(
    draftRow({ workflowStatus: 'draft', internalFactReceipt: { threadManuallyEdited: true } }),
  ),
  true,
);
assert.equal(someDraftProtectedFromAutoThreadOverwrite(draftRow({ scheduledAt: '2026-12-30T12:00:00.000Z' })), true);
assert.equal(someDraftProtectedFromAutoThreadOverwrite(draftRow({ postizDraftRef: 'pz-1' })), true);
assert.equal(someDraftProtectedFromAutoThreadOverwrite(draftRow({})), false);

assert.equal(
  someDraftAllowsBlogBackgroundCompose(
    draftRow({ internalFactReceipt: { blogComposeStatus: 'pending' } }),
  ),
  true,
);
assert.equal(
  someDraftAllowsBlogBackgroundCompose(draftRow({ internalFactReceipt: { blogComposeStatus: 'ready' } })),
  false,
);
assert.equal(
  someDraftAllowsBlogBackgroundCompose(
    draftRow({ workflowStatus: 'godkjent', internalFactReceipt: { blogComposeStatus: 'pending' } }),
  ),
  false,
);

const pendingFresh = draftRow({
  internalFactReceipt: { blogComposeStatus: 'pending' },
  updatedAt: new Date().toISOString(),
});
assert.equal(someDraftQualityRefreshShouldSkipEntirely(pendingFresh), true);
assert.equal(someDraftAllowsQualityRefreshThreadRegen(pendingFresh), false);

const pendingStale = draftRow({
  internalFactReceipt: { blogComposeStatus: 'pending' },
  updatedAt: new Date(Date.now() - blogComposePendingTimeoutMs() - 60_000).toISOString(),
});
assert.equal(someDraftQualityRefreshShouldSkipEntirely(pendingStale), false);
assert.equal(someDraftAllowsQualityRefreshThreadRegen(pendingStale), true);

const merged = mergeBlogComposeReceipt(
  { cmsId: 'cms-1', threadManuallyEdited: true },
  { blogComposeStatus: 'failed', blogComposeError: 'feil' },
);
assert.equal(merged.threadManuallyEdited, true);
assert.equal(merged.cmsId, 'cms-1');

console.log('lib/admin/publishing-studio/some-motor/some-draft-auto-guard.test.ts: ok');