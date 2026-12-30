import assert from 'node:assert/strict';

import { ensureListmonkApprovalStillActive } from '@/lib/admin/nyhetsbrev/listmonk-schedule';

const stops: number[] = [];

async function run() {
  const prevFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.includes('/status') && init?.method === 'PUT') {
      const body = JSON.parse(String(init.body ?? '{}')) as { status?: string };
      if (body.status === 'cancelled') {
        return new Response(JSON.stringify({ data: { id: 1, status: 'scheduled' } }), {
          status: 400,
        });
      }
      if (body.status === 'draft') {
        stops.push(1);
        return new Response(JSON.stringify({ data: { id: 1, status: 'draft' } }), { status: 200 });
      }
    }
    if (url.includes('/api/campaigns/1') && (!init?.method || init.method === 'GET')) {
      return new Response(JSON.stringify({ data: { id: 1, status: 'scheduled' } }), { status: 200 });
    }
    return new Response('{}', { status: 404 });
  };

  try {
    process.env.LISTMONK_API_URL = 'https://listmonk.test';
    process.env.LISTMONK_API_KEY = 'test-key';

    const inactive = await ensureListmonkApprovalStillActive(async () => false, 1);
    assert.equal(inactive.ok, false);
    assert.equal(stops.length, 1);

    const active = await ensureListmonkApprovalStillActive(async () => true, 1);
    assert.equal(active.ok, true);
  } finally {
    globalThis.fetch = prevFetch;
    delete process.env.LISTMONK_API_URL;
    delete process.env.LISTMONK_API_KEY;
  }

  console.log('lib/admin/nyhetsbrev/listmonk-schedule-race.test.ts: ok');
}

run();