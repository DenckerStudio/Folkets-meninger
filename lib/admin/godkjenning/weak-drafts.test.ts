import assert from 'node:assert/strict';
import {
  buildSomeDraftWeakClassifications,
  classifySomeDraftWeak,
  markDuplicateSomeWeakDrafts,
  partitionWeakEditorialQueueItems,
} from '@/lib/admin/godkjenning/weak-drafts';
import type { EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';

assert.equal(
  classifySomeDraftWeak({
    bodyText: '',
    channel: 'bluesky',
    relatedId: 'sak-1',
    qualityGate: { ok: true, reasons: [] },
  }).weak,
  true,
);

const dupes = markDuplicateSomeWeakDrafts([
  {
    id: 'a',
    bodyText: 'Lang tekst',
    channel: 'bluesky',
    relatedId: 'sak-1',
    qualityGate: { ok: true, reasons: [] },
  },
  {
    id: 'b',
    bodyText: 'kort',
    channel: 'bluesky',
    relatedId: 'sak-1',
    qualityGate: { ok: false, reasons: ['feil'] },
  },
]);
assert.equal(dupes.get('b')?.weak, true);
assert.equal(dupes.get('b')?.reasons.includes('duplicate'), true);

const cls = buildSomeDraftWeakClassifications([
  {
    id: 'weak-1',
    bodyText: 'feil gate',
    channel: 'bluesky',
    relatedId: 'sak-1',
    qualityGate: { ok: false, reasons: ['feil'] },
  },
]);
assert.equal(cls.get('weak-1')?.weak, true);

const part = partitionWeakEditorialQueueItems(
  [
    {
      key: 'some-utkast:weak-1',
      contentType: 'some-utkast',
      contentId: 'weak-1',
      title: 'SoMe',
      ingress: 'tekst',
      status: 'til_vurdering',
      statusLabel: '',
      updatedAt: '',
      calendarAt: '',
      sourceCount: 0,
      factReceiptReadiness: 'mangler',
      priority: 0,
      reviewHref: '',
      hint: null,
    } satisfies EditorialQueueItem,
  ],
  { someWeakByContentId: cls },
);
assert.equal(part.weak.length, 1);

const partEmpty = partitionWeakEditorialQueueItems([
  {
    key: 'some-utkast:1',
    contentType: 'some-utkast',
    contentId: '1',
    title: '',
    ingress: '',
    status: 'til_vurdering',
    statusLabel: '',
    updatedAt: '',
    calendarAt: '',
    sourceCount: 0,
    factReceiptReadiness: 'mangler',
    priority: 0,
    reviewHref: '',
    hint: null,
  } satisfies EditorialQueueItem,
]);
assert.equal(partEmpty.weak.length, 1);

console.log('lib/admin/godkjenning/weak-drafts.test.ts: ok');