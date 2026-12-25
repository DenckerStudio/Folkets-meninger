import assert from 'node:assert/strict';
import {
  filterOrdVsHandlingDraftsByStatus,
  sortOrdVsHandlingDraftsForQueue,
} from '@/lib/admin/ord-vs-handling/workflow-status';

const drafts = [
  {
    id: '1',
    workflowStatus: 'avvist' as const,
    updatedAt: '2025-01-02T00:00:00Z',
  },
  {
    id: '2',
    workflowStatus: 'til_vurdering' as const,
    updatedAt: '2025-01-03T00:00:00Z',
  },
  {
    id: '3',
    workflowStatus: 'til_vurdering' as const,
    updatedAt: '2025-01-01T00:00:00Z',
  },
];

assert.equal(filterOrdVsHandlingDraftsByStatus(drafts, 'til_vurdering').length, 2);
const sorted = sortOrdVsHandlingDraftsForQueue(drafts);
assert.equal(sorted[0]?.id, '2');
assert.equal(sorted[1]?.id, '3');

console.log('lib/admin/ord-vs-handling/workflow-status.test.ts ok');