import assert from 'node:assert/strict';
import { shortenShareUrlWithConfig } from '@/lib/share/shlink-shorten-core';

const originalFetch = globalThis.fetch;

async function run() {
  const missing = await shortenShareUrlWithConfig('https://www.folkets-meninger.no/', {
    baseUrl: 'https://lenke.heyklever.app',
    apiKey: null,
    configured: false,
  });
  assert.deepEqual(missing, {
    shortUrl: 'https://www.folkets-meninger.no/',
    shortened: false,
  });

  globalThis.fetch = async () => {
    throw new Error('network down');
  };
  const networkFail = await shortenShareUrlWithConfig(
    'https://www.folkets-meninger.no/avstemninger',
    {
      baseUrl: 'https://lenke.heyklever.app',
      apiKey: 'test-key',
      configured: true,
    },
  );
  assert.equal(networkFail.shortened, false);

  globalThis.fetch = async () =>
    new Response(JSON.stringify({ shortUrl: 'https://lenke.heyklever.app/abc' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  const success = await shortenShareUrlWithConfig(
    'https://www.folkets-meninger.no/dashboard/sak/1',
    {
      baseUrl: 'https://lenke.heyklever.app',
      apiKey: 'test-key',
      configured: true,
    },
  );
  assert.equal(success.shortened, true);
  assert.equal(success.shortUrl, 'https://lenke.heyklever.app/abc');
}

run()
  .then(() => {
    globalThis.fetch = originalFetch;
    console.log('lib/share/shlink-shorten-core.test.ts: ok');
  })
  .catch((error) => {
    globalThis.fetch = originalFetch;
    throw error;
  });