import assert from 'node:assert/strict';
import {
  isAllowedNotificationClickUrl,
  parsePushEventPayload,
  resolveNotificationClickPath,
  notificationTagFromPayload,
} from '@/lib/admin/notifications/sw-client';

assert.equal(isAllowedNotificationClickUrl('/dashboard/admin/varsler'), true);
assert.equal(isAllowedNotificationClickUrl('https://evil.example/phish'), false);
assert.equal(isAllowedNotificationClickUrl('//evil.example'), false);
assert.equal(isAllowedNotificationClickUrl(null), false);

assert.equal(resolveNotificationClickPath('https://evil'), '/dashboard/admin/varsler');
assert.equal(resolveNotificationClickPath('/dashboard/admin/drift'), '/dashboard/admin/drift');

const parsed = parsePushEventPayload({
  title: 'Driftsfeil',
  data: { id: 'x', type: 'ops_error', url: '/dashboard/admin/drift' },
});
assert.ok(parsed);
assert.equal(parsed?.title, 'Driftsfeil');
assert.equal(parsed?.data.url, '/dashboard/admin/drift');

const blockedUrl = parsePushEventPayload({
  title: 'Blogg',
  data: { url: 'https://attacker.example' },
});
assert.ok(blockedUrl);
assert.equal(blockedUrl?.data.url, null);

assert.equal(
  notificationTagFromPayload({
    title: 'T',
    data: { type: 'blog' },
  }),
  'fm-admin-blog',
);

console.log('lib/admin/notifications/sw-client.test.ts: ok');