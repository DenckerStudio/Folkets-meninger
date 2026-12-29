import assert from 'node:assert/strict';
import {
  buildReopenFactReceiptAfterFailedIngest,
  mergeClosedHoldingItemsRaw,
  sortOpenHoldingRowsForIngest,
} from '@/lib/admin/publishing-studio/newsletter-holding-consume';

const sorted = sortOpenHoldingRowsForIngest([
  {
    id: 'b',
    updatedAt: 'x',
    workflowStatus: 'til_godkjenning',
    generationFingerprint: 'blog_approval_newsletter_week:2026-W02',
  },
  {
    id: 'a',
    updatedAt: 'y',
    workflowStatus: 'til_godkjenning',
    generationFingerprint: 'blog_approval_newsletter_week:2026-W01',
  },
]);
assert.equal(sorted[0]?.id, 'a');

const merged = mergeClosedHoldingItemsRaw([
  {
    id: '1',
    updatedAtAfterClose: 't1',
    workflowStatusAfterClose: 'avvist',
    itemsRaw: [
      {
        id: 'blog:a',
        kind: 'blog',
        title: 'A',
        url: 'https://www.folkets-meninger.no/blogg/a',
      },
    ],
    previousWorkflowStatus: 'til_godkjenning',
    previousInternalFactReceipt: {},
  },
  {
    id: '2',
    updatedAtAfterClose: 't2',
    workflowStatusAfterClose: 'avvist',
    itemsRaw: [
      {
        id: 'blog:b',
        kind: 'blog',
        title: 'B',
        url: 'https://www.folkets-meninger.no/blogg/b',
        custom: true,
      },
    ],
    previousWorkflowStatus: 'til_godkjenning',
    previousInternalFactReceipt: {},
  },
]);

const rows = merged as Array<Record<string, unknown>>;
assert.equal(rows.length, 2);
assert.equal(rows[1]?.custom, true);

const reopened = buildReopenFactReceiptAfterFailedIngest({
  consumedByWeeklyIngest: 'wk-1',
  consumedAt: '2026-01-01',
  schema: 'fm-newsletter-fact-receipt-v1',
});
assert.equal('consumedByWeeklyIngest' in reopened, false);

console.log('lib/admin/publishing-studio/newsletter-holding-consume.test.ts: ok');