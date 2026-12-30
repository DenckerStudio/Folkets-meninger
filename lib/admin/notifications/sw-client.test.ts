import assert from 'node:assert/strict';
import {
  isAllowedNotificationClickUrl,
  isSafeAdminNotificationRelativeUrl,
  parsePushEventPayload,
  resolveNotificationClickPath,
  notificationTagFromPayload,
} from '@/lib/admin/notifications/sw-client';

const ORIGIN = 'https://fm-admin.example';

assert.equal(isSafeAdminNotificationRelativeUrl('/dashboard/admin/varsler', ORIGIN), true);
assert.equal(isAllowedNotificationClickUrl('/dashboard/admin/varsler', ORIGIN), true);
assert.equal(isSafeAdminNotificationRelativeUrl('https://evil.example/phish', ORIGIN), false);
assert.equal(isSafeAdminNotificationRelativeUrl('//evil', ORIGIN), false);
assert.equal(isSafeAdminNotificationRelativeUrl('https://evil', ORIGIN), false);
assert.equal(isSafeAdminNotificationRelativeUrl('javascript:alert(1)', ORIGIN), false);
assert.equal(isSafeAdminNotificationRelativeUrl('/\\evil.example', ORIGIN), false);
assert.equal(isSafeAdminNotificationRelativeUrl('/\t/evil.example', ORIGIN), false);
assert.equal(isSafeAdminNotificationRelativeUrl('/\r/evil.example', ORIGIN), false);
assert.equal(isSafeAdminNotificationRelativeUrl(null, ORIGIN), false);

assert.equal(resolveNotificationClickPath('https://evil', ORIGIN), '/dashboard/admin/varsler');
assert.equal(resolveNotificationClickPath('/dashboard/admin/drift', ORIGIN), '/dashboard/admin/drift');
assert.equal(resolveNotificationClickPath('/\\evil.example', ORIGIN), '/dashboard/admin/varsler');

const parsed = parsePushEventPayload(
  {
    title: 'Driftsfeil',
    data: { id: 'x', type: 'ops_error', url: '/dashboard/admin/drift' },
  },
  ORIGIN,
);
assert.ok(parsed);
assert.equal(parsed?.title, 'Driftsfeil');
assert.equal(parsed?.data.url, '/dashboard/admin/drift');

const blockedUrl = parsePushEventPayload(
  {
    title: 'Blogg',
    data: { url: 'https://attacker.example' },
  },
  ORIGIN,
);
assert.ok(blockedUrl);
assert.equal(blockedUrl?.data.url, null);

const backslashBypass = parsePushEventPayload(
  {
    title: 'X',
    data: { url: '/\\evil.example' },
  },
  ORIGIN,
);
assert.ok(backslashBypass);
assert.equal(backslashBypass?.data.url, null);

assert.equal(
  notificationTagFromPayload({
    title: 'T',
    data: { type: 'blog' },
  }),
  'fm-admin-blog',
);

console.log('lib/admin/notifications/sw-client.test.ts: ok');