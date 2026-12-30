import assert from 'node:assert/strict';

async function run() {
  const prevLists = process.env.LISTMONK_NEWSLETTER_LIST_IDS;
  const prevFrom = process.env.LISTMONK_FROM_EMAIL;
  const prevUrl = process.env.LISTMONK_API_URL;
  const prevKey = process.env.LISTMONK_API_KEY;

  delete process.env.LISTMONK_NEWSLETTER_LIST_IDS;
  process.env.LISTMONK_FROM_EMAIL = 'nyhetsbrev@example.test';
  process.env.LISTMONK_API_URL = 'https://listmonk.example.test';
  process.env.LISTMONK_API_KEY = 'test-key';

  const { resolveListmonkNewsletterListConfig } = await import('@/lib/admin/nyhetsbrev/listmonk-config');
  const missing = resolveListmonkNewsletterListConfig();
  assert.equal(missing.ok, false);

  process.env.LISTMONK_NEWSLETTER_LIST_IDS = '12, 0, 15';
  const ok = resolveListmonkNewsletterListConfig();
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.deepEqual(ok.listIds, [12, 15]);
  }

  if (prevLists === undefined) delete process.env.LISTMONK_NEWSLETTER_LIST_IDS;
  else process.env.LISTMONK_NEWSLETTER_LIST_IDS = prevLists;
  if (prevFrom === undefined) delete process.env.LISTMONK_FROM_EMAIL;
  else process.env.LISTMONK_FROM_EMAIL = prevFrom;
  if (prevUrl === undefined) delete process.env.LISTMONK_API_URL;
  else process.env.LISTMONK_API_URL = prevUrl;
  if (prevKey === undefined) delete process.env.LISTMONK_API_KEY;
  else process.env.LISTMONK_API_KEY = prevKey;

  console.log('lib/admin/nyhetsbrev/listmonk-config.test.ts: ok');
}

run();