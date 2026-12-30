import assert from 'node:assert/strict';
import type { NotificationDelivery } from '@/lib/admin/notifications/delivery';
import { notifyAdmin } from '@/lib/admin/notifications/notify';
import type {
  AdminNotificationType,
  NotifyAdminInput,
  StoredAdminNotification,
} from '@/lib/admin/notifications/types';

const sampleInput: NotifyAdminInput = {
  type: 'ops_error',
  severity: 'error',
  title: 'Test',
  body: 'Melding',
  url: null,
};

const stored: StoredAdminNotification = {
  ...sampleInput,
  id: '11111111-1111-4111-8111-111111111111',
  read_at: null,
  created_at: new Date().toISOString(),
};

async function run(): Promise<void> {
  let deliverCalls = 0;
  const delivery: NotificationDelivery = {
    async deliver() {
      deliverCalls += 1;
      throw new Error('simulated delivery failure');
    },
  };

  const result = await notifyAdmin(sampleInput, {
    insert: async () => stored,
    loadPreferences: async () => ({
      adminUserIds: ['admin-1'],
      disabledByUser: new Map<string, Set<AdminNotificationType>>([
        ['admin-1', new Set<AdminNotificationType>(['ops_error'])],
      ]),
    }),
    delivery,
  });

  assert.equal(result.id, stored.id);
  assert.equal(deliverCalls, 0);

  deliverCalls = 0;
  await notifyAdmin(sampleInput, {
    insert: async () => stored,
    loadPreferences: async () => ({
      adminUserIds: ['admin-1'],
      disabledByUser: new Map(),
    }),
    delivery,
  });
  assert.equal(deliverCalls, 1);

  let threw = false;
  try {
    await notifyAdmin(sampleInput, {
      insert: async () => stored,
      loadPreferences: async () => ({
        adminUserIds: ['admin-1'],
        disabledByUser: new Map(),
      }),
      delivery,
    });
  } catch {
    threw = true;
  }
  assert.equal(threw, false);

  console.log('lib/admin/notifications/notify.test.ts: ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});