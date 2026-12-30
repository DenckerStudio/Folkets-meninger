import assert from 'node:assert/strict';
import { handleInternalAdminNotifyPost } from '@/lib/admin/notifications/internal-notify-api';
import { FM_ADMIN_NOTIFY_HEADER } from '@/lib/admin/notifications/internal-notify-auth';
import type { StoredAdminNotification } from '@/lib/admin/notifications/types';

const originalKey = process.env.ADMIN_NOTIFY_API_KEY;
process.env.ADMIN_NOTIFY_API_KEY = 'notify-api-test-key';

async function run(): Promise<void> {
  const unauthorized = await handleInternalAdminNotifyPost(new Request('http://localhost'));
  assert.equal(unauthorized.status, 401);

  const invalidJson = await handleInternalAdminNotifyPost(
    new Request('http://localhost', {
      method: 'POST',
      headers: { [FM_ADMIN_NOTIFY_HEADER]: 'notify-api-test-key' },
    }),
  );
  assert.equal(invalidJson.status, 400);

  const invalidBody = await handleInternalAdminNotifyPost(
    new Request('http://localhost', {
      method: 'POST',
      headers: {
        [FM_ADMIN_NOTIFY_HEADER]: 'notify-api-test-key',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ type: 'not-a-type', severity: 'info', title: 't', body: 'b' }),
    }),
  );
  assert.equal(invalidBody.status, 400);

  const stored: StoredAdminNotification = {
    id: '22222222-2222-4222-8222-222222222222',
    type: 'blog',
    severity: 'info',
    title: 'Tittel',
    body: 'Brødtekst',
    url: null,
    read_at: null,
    created_at: '2026-01-01T00:00:00.000Z',
  };

  const ok = await handleInternalAdminNotifyPost(
    new Request('http://localhost', {
      method: 'POST',
      headers: {
        [FM_ADMIN_NOTIFY_HEADER]: 'notify-api-test-key',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        type: 'blog',
        severity: 'info',
        title: 'Tittel',
        body: 'Brødtekst',
      }),
    }),
    async () => stored,
  );
  assert.equal(ok.status, 201);
  assert.equal(ok.body.id, stored.id);

  if (originalKey === undefined) delete process.env.ADMIN_NOTIFY_API_KEY;
  else process.env.ADMIN_NOTIFY_API_KEY = originalKey;

  console.log('lib/admin/notifications/internal-notify-api.test.ts: ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});