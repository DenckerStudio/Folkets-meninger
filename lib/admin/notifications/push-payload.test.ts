import assert from 'node:assert/strict';
import {
  LOCK_SCREEN_PUSH_TITLE_BY_TYPE,
  buildWebPushClientPayload,
} from '@/lib/admin/notifications/push-payload';
import type { StoredAdminNotification } from '@/lib/admin/notifications/types';

const sensitive: StoredAdminNotification = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  type: 'new_user',
  severity: 'info',
  title: 'Ola Nordmann registrerte seg',
  body: 'E-post: ola@privat.no — BankID bekreftet',
  url: '/dashboard/admin/brukere',
  read_at: null,
  created_at: '2026-01-01T00:00:00.000Z',
};

const payload = buildWebPushClientPayload(sensitive);
const serialized = JSON.stringify(payload);

assert.equal(payload.title, LOCK_SCREEN_PUSH_TITLE_BY_TYPE.new_user);
assert.equal(payload.data.id, sensitive.id);
assert.equal(payload.data.url, sensitive.url);
assert.equal(payload.data.type, 'new_user');

assert.ok(!serialized.includes('Ola Nordmann'));
assert.ok(!serialized.includes('ola@privat'));
assert.ok(!serialized.includes('BankID'));
assert.ok(!serialized.includes(sensitive.body));
assert.ok(!serialized.includes(sensitive.title));

console.log('lib/admin/notifications/push-payload.test.ts: ok');