import assert from 'node:assert/strict';
import {
  countPendingEditorialQueueItems,
  isEditorialQueueItemPending,
} from '@/lib/admin/godkjenning/pending-count-queue';
import type { EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';

function stubItem(
  partial: Pick<EditorialQueueItem, 'status' | 'contentType'> &
    Partial<EditorialQueueItem>,
): EditorialQueueItem {
  return {
    key: 'sammendrag:1',
    contentId: '1',
    title: 'T',
    ingress: null,
    statusLabel: 'Til vurdering',
    updatedAt: new Date().toISOString(),
    calendarAt: new Date().toISOString(),
    sourceCount: 0,
    factReceiptReadiness: 'mangler',
    priority: 1,
    reviewHref: '/godkjenning',
    hint: null,
    ...partial,
  };
}

assert.equal(isEditorialQueueItemPending('ny'), true);
assert.equal(isEditorialQueueItemPending('avvist'), false);

const sample: EditorialQueueItem[] = [
  stubItem({ contentType: 'sammendrag', status: 'ny', key: 'sammendrag:a' }),
  stubItem({ contentType: 'oversettelse', status: 'ny', key: 'oversettelse:b' }),
  stubItem({ contentType: 'innspill-forslag', status: 'ny', key: 'innspill-forslag:c' }),
  stubItem({ contentType: 'blogginnlegg', status: 'avvist', key: 'blogginnlegg:d' }),
];

assert.equal(countPendingEditorialQueueItems(sample), 3);

console.log('lib/admin/godkjenning/pending-count-queue.test.ts: ok');