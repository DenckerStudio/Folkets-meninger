import assert from 'node:assert/strict';
import { finishAdminJsonAction } from '@/lib/admin/godkjenning/client-json-action';

let queueRefreshes = 0;
const ok = finishAdminJsonAction({ ok: true, data: { error: undefined } }, {
  setError: () => {},
  onQueueRefresh: () => {
    queueRefreshes += 1;
  },
  onSuccess: () => {},
});

assert.equal(ok, true);

finishAdminJsonAction({ ok: false, error: 'Feil' }, {
  setError: () => {},
  onQueueRefresh: () => {
    queueRefreshes += 1;
  },
});

assert.equal(queueRefreshes, 1);

console.log('lib/admin/godkjenning/client-json-action.test.ts: ok');