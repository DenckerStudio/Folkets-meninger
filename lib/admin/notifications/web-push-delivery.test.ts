import assert from 'node:assert/strict';
import type { AdminNotificationType } from '@/lib/admin/notifications/types';
import type { StoredAdminNotification } from '@/lib/admin/notifications/types';
import {
  deliverWebPushToSubscriptions,
  isPushSubscriptionGone,
} from '@/lib/admin/notifications/web-push-delivery';
import type { AdminPushSubscriptionRow } from '@/lib/admin/notifications/repository';

assert.equal(isPushSubscriptionGone(410), true);
assert.equal(isPushSubscriptionGone(404), true);
assert.equal(isPushSubscriptionGone(500), false);

const notification: StoredAdminNotification = {
  id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  type: 'ops_error',
  severity: 'error',
  title: 'Hemmelig feilmelding',
  body: 'Stack trace med tokens',
  url: null,
  read_at: null,
  created_at: '2026-01-01T00:00:00.000Z',
};

const row: AdminPushSubscriptionRow = {
  id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  user_id: 'user-1',
  endpoint: 'https://push.example/sub/1',
  p256dh: 'key',
  auth_key: 'auth',
  user_agent: null,
  created_at: '2026-01-01T00:00:00.000Z',
  last_used_at: '2026-01-01T00:00:00.000Z',
};

async function run(): Promise<void> {
  let sendCount = 0;
  await deliverWebPushToSubscriptions(notification, {
    listSubscriptions: async () => [row],
    loadPreferences: async () => ({
      disabledByUser: new Map<string, Set<AdminNotificationType>>([
        ['user-1', new Set<AdminNotificationType>(['ops_error'])],
      ]),
    }),
    sendNotification: async () => {
      sendCount += 1;
    },
    removeSubscription: async () => {
      throw new Error('should not remove');
    },
    touchSubscription: async () => {},
  });
  assert.equal(sendCount, 0);

  const removed: string[] = [];
  sendCount = 0;
  await deliverWebPushToSubscriptions(notification, {
    listSubscriptions: async () => [row],
    loadPreferences: async () => ({
      disabledByUser: new Map(),
    }),
    sendNotification: async () => {
      sendCount += 1;
      const err = new Error('gone') as Error & { statusCode: number };
      err.statusCode = 410;
      throw err;
    },
    removeSubscription: async (endpoint) => {
      removed.push(endpoint);
    },
    touchSubscription: async () => {
      throw new Error('should not touch after 410');
    },
  });
  assert.equal(sendCount, 1);
  assert.deepEqual(removed, [row.endpoint]);

  console.log('lib/admin/notifications/web-push-delivery.test.ts: ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});