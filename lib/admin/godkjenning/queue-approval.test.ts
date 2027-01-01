import assert from 'node:assert/strict';
import {
  editorialQueueItemNeedsOwnerApproval,
  filterEditorialQueueNeedingOwnerApproval,
} from '@/lib/admin/godkjenning/queue-approval';
import type { EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';

function stub(
  partial: Pick<EditorialQueueItem, 'contentType' | 'status'>,
): EditorialQueueItem {
  return {
    key: `${partial.contentType}:1`,
    contentId: '1',
    title: 'Tittel',
    ingress: null,
    statusLabel: '',
    updatedAt: new Date().toISOString(),
    calendarAt: new Date().toISOString(),
    sourceCount: 0,
    factReceiptReadiness: 'mangler',
    priority: 1,
    reviewHref: '/',
    hint: null,
    ...partial,
  };
}

assert.equal(
  editorialQueueItemNeedsOwnerApproval(stub({ contentType: 'blogginnlegg', status: 'utkast' })),
  false,
);
assert.equal(
  editorialQueueItemNeedsOwnerApproval(stub({ contentType: 'blogginnlegg', status: 'til_vurdering' })),
  true,
);
assert.equal(
  editorialQueueItemNeedsOwnerApproval(stub({ contentType: 'sammendrag', status: 'ny' })),
  true,
);

assert.equal(
  editorialQueueItemNeedsOwnerApproval(stub({ contentType: 'debattutkast', status: 'utkast' })),
  true,
);
assert.equal(
  editorialQueueItemNeedsOwnerApproval(stub({ contentType: 'avstemningsutkast', status: 'utkast' })),
  true,
);

assert.equal(editorialQueueItemNeedsOwnerApproval(stub({ contentType: 'blogginnlegg', status: 'ny' })), true);
assert.equal(editorialQueueItemNeedsOwnerApproval(stub({ contentType: 'blogginnlegg', status: 'utløpt' })), false);

const filtered = filterEditorialQueueNeedingOwnerApproval([
  stub({ contentType: 'blogginnlegg', status: 'utkast' }),
  stub({ contentType: 'some-utkast', status: 'til_vurdering' }),
  stub({ contentType: 'debattutkast', status: 'utkast' }),
]);
assert.equal(filtered.length, 2);

console.log('lib/admin/godkjenning/queue-approval.test.ts: ok');