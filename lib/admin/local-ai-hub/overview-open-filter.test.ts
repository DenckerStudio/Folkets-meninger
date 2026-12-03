import assert from 'node:assert/strict';

import {
  isInactiveLinkedPullRow,
  isOpenVikunjaTask,
  shouldIncludeFinishedOverviewRow,
} from '@/lib/admin/local-ai-hub/overview-open-filter';
import type { LocalAiFinishedRow } from '@/lib/admin/local-ai-hub/overview-types';

function row(partial: Partial<LocalAiFinishedRow> & Pick<LocalAiFinishedRow, 'failed'>): LocalAiFinishedRow {
  return {
    taskId: 1,
    title: 'Test',
    failureComment: null,
    pr: null,
    prError: null,
    ci: null,
    ciError: null,
    pixel: 'unknown',
    friction: 'unknown',
    localReview: 'unknown',
    previewUrl: null,
    files: [],
    filesError: null,
    approval: { canApprove: false, reasons: [] },
    ...partial,
  };
}

assert.equal(isOpenVikunjaTask({ id: 1, title: 'a', description: '', done: false }), true);
assert.equal(isOpenVikunjaTask({ id: 1, title: 'a', description: '', done: true }), false);

const openPr = {
  number: 1,
  title: 'PR',
  url: 'https://example.com',
  state: 'open' as const,
  merged: false,
  headSha: 'abc',
  headRef: 'cursor/x',
  mergeable: true,
};

assert.equal(
  shouldIncludeFinishedOverviewRow(row({ failed: false, pr: openPr })),
  true,
);
assert.equal(
  shouldIncludeFinishedOverviewRow(
    row({ failed: false, pr: { ...openPr, merged: true } }),
  ),
  false,
);
assert.equal(
  shouldIncludeFinishedOverviewRow(
    row({ failed: false, pr: { ...openPr, state: 'closed', merged: false } }),
  ),
  false,
);
assert.equal(shouldIncludeFinishedOverviewRow(row({ failed: false, pr: null })), true);
assert.equal(shouldIncludeFinishedOverviewRow(row({ failed: true, pr: null })), true);
assert.equal(
  shouldIncludeFinishedOverviewRow(
    row({ failed: true, pr: { ...openPr, merged: true } }),
  ),
  false,
);

assert.equal(
  isInactiveLinkedPullRow(row({ failed: false, pr: { ...openPr, merged: true } })),
  true,
);
assert.equal(isInactiveLinkedPullRow(row({ failed: false, pr: openPr })), false);
assert.equal(isInactiveLinkedPullRow(row({ failed: true, pr: openPr })), false);

console.log('lib/admin/local-ai-hub/overview-open-filter.test.ts: ok');