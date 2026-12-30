import assert from 'node:assert/strict';
import { classifyNyhetsbrevReject } from '@/lib/admin/nyhetsbrev/reject-policy';

assert.equal(classifyNyhetsbrevReject('til_godkjenning', null), 'editable');
assert.equal(classifyNyhetsbrevReject('draft', null), 'editable');
assert.equal(classifyNyhetsbrevReject('godkjent', null), 'godkjent_inflight');
assert.equal(classifyNyhetsbrevReject('godkjent', '42'), 'listmonk_cancel_required');
assert.equal(classifyNyhetsbrevReject('scheduled', '7'), 'listmonk_cancel_required');
assert.equal(classifyNyhetsbrevReject('scheduled', null), 'not_allowed');
assert.equal(classifyNyhetsbrevReject('avvist', null), 'not_allowed');

console.log('lib/admin/nyhetsbrev/reject-policy.test.ts: ok');