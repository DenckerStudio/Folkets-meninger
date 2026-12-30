import assert from 'node:assert/strict';
import {
  markAdminNotificationReadOptimistic,
  varslerFallbackPathForNotificationId,
} from '@/lib/admin/notifications/mark-read-client';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

assert.equal(varslerFallbackPathForNotificationId(null), adminHubRoutes.varsler);
assert.equal(varslerFallbackPathForNotificationId(''), adminHubRoutes.varsler);
assert.equal(
  varslerFallbackPathForNotificationId('abc-123'),
  `${adminHubRoutes.varsler}?id=abc-123`,
);

async function runOptimisticTests(): Promise<void> {
  let localRead = false;
  let badgeDelta = 0;
  const calls: string[] = [];

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input, init) => {
    calls.push(String(input));
    assert.equal(init?.method, 'PATCH');
    assert.equal((init as RequestInit)?.keepalive, true);
    return new Response(null, { status: 200 });
  }) as typeof fetch;

  await markAdminNotificationReadOptimistic({
    id: 'n1',
    wasUnread: true,
    onMarkLocal: () => {
      localRead = true;
    },
    onBadgeDelta: (d) => {
      badgeDelta += d;
    },
  });

  assert.equal(localRead, true);
  assert.equal(badgeDelta, -1);
  assert.equal(calls.length, 1);

  localRead = false;
  badgeDelta = 0;
  calls.length = 0;
  globalThis.fetch = (async () => new Response(null, { status: 500 })) as typeof fetch;

  let reverted = false;
  await markAdminNotificationReadOptimistic({
    id: 'n2',
    wasUnread: true,
    onMarkLocal: () => {
      localRead = true;
    },
    onRevertLocal: () => {
      reverted = true;
    },
    onBadgeDelta: (d) => {
      badgeDelta += d;
    },
  });

  assert.equal(reverted, true);
  assert.equal(badgeDelta, 0);

  await markAdminNotificationReadOptimistic({
    id: 'n3',
    wasUnread: false,
    onMarkLocal: () => {
      throw new Error('should not run');
    },
  });

  globalThis.fetch = originalFetch;
}

runOptimisticTests()
  .then(() => {
    console.log('lib/admin/notifications/mark-read-client.test.ts: ok');
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });