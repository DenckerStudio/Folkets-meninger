import assert from 'node:assert/strict';
import {
  DEFAULT_SHLINK_BASE_URL,
  LEGACY_SHLINK_BASE_URL,
} from '@/lib/admin/shlink/defaults';
import { shortenShareUrlWithConfig } from '@/lib/share/shlink-shorten-core';

const originalFetch = globalThis.fetch;

async function run() {
  const missing = await shortenShareUrlWithConfig('https://www.folkets-meninger.no/', {
    baseUrl: DEFAULT_SHLINK_BASE_URL,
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
      baseUrl: DEFAULT_SHLINK_BASE_URL,
      apiKey: 'test-key',
      configured: true,
    },
  );
  assert.equal(networkFail.shortened, false);

  globalThis.fetch = async () =>
    new Response(JSON.stringify({ shortUrl: `${DEFAULT_SHLINK_BASE_URL}/abc` }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  const success = await shortenShareUrlWithConfig(
    'https://www.folkets-meninger.no/dashboard/sak/1',
    {
      baseUrl: DEFAULT_SHLINK_BASE_URL,
      apiKey: 'test-key',
      configured: true,
    },
  );
  assert.equal(success.shortened, true);
  assert.equal(success.shortUrl, `${DEFAULT_SHLINK_BASE_URL}/abc`);

  globalThis.fetch = async () =>
    new Response(JSON.stringify({ shortUrl: `${LEGACY_SHLINK_BASE_URL}/legacy` }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  const legacy = await shortenShareUrlWithConfig('https://www.folkets-meninger.no/', {
    baseUrl: DEFAULT_SHLINK_BASE_URL,
    apiKey: 'test-key',
    configured: true,
  });
  assert.equal(legacy.shortened, true);
  assert.equal(legacy.shortUrl, `${LEGACY_SHLINK_BASE_URL}/legacy`);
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