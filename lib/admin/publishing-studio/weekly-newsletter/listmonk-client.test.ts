import assert from 'node:assert/strict';
import { createListmonkDraftCampaign } from '@/lib/admin/publishing-studio/weekly-newsletter/listmonk-client';

const saved: Record<string, string | undefined> = {
  LISTMONK_API_URL: process.env.LISTMONK_API_URL,
  LISTMONK_API_KEY: process.env.LISTMONK_API_KEY,
  LISTMONK_FROM_EMAIL: process.env.LISTMONK_FROM_EMAIL,
  LISTMONK_NEWSLETTER_LIST_IDS: process.env.LISTMONK_NEWSLETTER_LIST_IDS,
};

function restore() {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

async function main(): Promise<void> {
  const originalFetch = globalThis.fetch;
  try {
    process.env.LISTMONK_API_URL = 'https://listmonk.example.test';
    process.env.LISTMONK_API_KEY = 'secret';
    process.env.LISTMONK_FROM_EMAIL = 'nyhetsbrev@folkets-meninger.no';
    process.env.LISTMONK_NEWSLETTER_LIST_IDS = '1';

    let postedBody: Record<string, unknown> | null = null;
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.includes('/api/campaigns') && init?.method === 'POST') {
        postedBody = JSON.parse(String(init.body)) as Record<string, unknown>;
        return new Response(JSON.stringify({ data: { id: 42, status: 'draft' } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(null, { status: 404 });
    };

    globalThis.fetch = fetchImpl;

    const result = await createListmonkDraftCampaign({
      name: 'Ukentlig test',
      subject: 'Ukens Folkets Meninger',
      body: '<p>Hei</p>',
    });

    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.status, 'draft');
      assert.equal(result.campaignId, 42);
    }
    const body = postedBody as Record<string, unknown> | null;
    assert.ok(body, 'forventet POST-body til Listmonk');
    assert.equal(body.status, 'draft');
  } finally {
    globalThis.fetch = originalFetch;
    restore();
  }

  console.log('lib/admin/publishing-studio/weekly-newsletter/listmonk-client.test.ts: ok');
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});