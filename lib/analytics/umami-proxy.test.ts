import assert from 'node:assert/strict';
import { getUmamiInternalBaseUrl, proxyToUmami } from '@/lib/analytics/umami-proxy';

delete process.env.UMAMI_INTERNAL_URL;
assert.equal(getUmamiInternalBaseUrl(), null);

process.env.UMAMI_INTERNAL_URL = 'http://umami.internal:3000/';
assert.equal(getUmamiInternalBaseUrl(), 'http://umami.internal:3000');

process.env.UMAMI_INTERNAL_URL = 'http://127.0.0.1:9';
void proxyToUmami('/script.js', { method: 'GET' })
  .then(async (failedScript) => {
    assert.equal(failedScript.status, 200);
    assert.match(await failedScript.text(), /umami unavailable/);
    console.log('lib/analytics/umami-proxy.test.ts ok');
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });