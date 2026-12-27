import assert from 'node:assert/strict';
import { abandonPendingSavedClose } from '@/lib/admin/content-feedback/pending-saved-close';

{
  const result = abandonPendingSavedClose(null);
  assert.equal(result.pending, null);
  assert.equal(result.shouldRefreshQueue, false);
}

{
  const result = abandonPendingSavedClose({ draftKey: 'ai_summary:900001' });
  assert.equal(result.pending, null);
  assert.equal(result.shouldRefreshQueue, true);
}

console.log('lib/admin/content-feedback/pending-saved-close.test.ts: ok');