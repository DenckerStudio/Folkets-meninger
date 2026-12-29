import assert from 'node:assert/strict';
import { adminSakPollTabQuery, resolveAdminSakPollTabId } from '@/lib/admin/sak-poll-tabs';

assert.equal(resolveAdminSakPollTabId(null), 'saker');
assert.equal(resolveAdminSakPollTabId('kandidater'), 'kandidater');
assert.equal(resolveAdminSakPollTabId('terskel-kandidater'), 'kandidater');
assert.equal(adminSakPollTabQuery('kandidater'), 'fane=kandidater');
assert.equal(adminSakPollTabQuery('saker'), '');

console.log('lib/admin/sak-poll-tabs.test.ts: ok');