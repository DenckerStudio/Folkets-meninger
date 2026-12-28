import assert from 'node:assert/strict';
import { fetchInteresseAggregatRowsFromN8n } from '@/lib/admin/oppfanget/interesse-signaler/n8n-fetch';

fetchInteresseAggregatRowsFromN8n(async () => {
  throw new Error('unreachable');
}).then((result) => {
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.reason, 'config');
  }
  console.log('lib/admin/oppfanget/interesse-signaler/n8n-fetch.test.ts: ok');
});