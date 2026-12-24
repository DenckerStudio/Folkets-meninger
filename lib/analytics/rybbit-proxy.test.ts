import assert from 'node:assert/strict';
import {
  buildRybbitUpstreamClientHeaders,
  getRybbitLanBaseUrl,
  proxyToRybbit,
} from '@/lib/analytics/rybbit-proxy';

delete process.env.RYBBIT_LAN_URL;
assert.equal(getRybbitLanBaseUrl(), null);

process.env.RYBBIT_LAN_URL = 'http://rybbit.lan:3085/';
assert.equal(getRybbitLanBaseUrl(), 'http://rybbit.lan:3085');

const headerRequest = new Request('http://localhost/api/rybbit/track', {
  headers: {
    'user-agent': 'fm-test',
    'x-forwarded-for': '203.0.113.1, 10.0.0.1',
    'cf-connecting-ip': '203.0.113.99',
    'content-type': 'application/json',
  },
});
const forwarded = buildRybbitUpstreamClientHeaders(headerRequest);
assert.equal(forwarded.get('user-agent'), 'fm-test');
assert.equal(forwarded.get('x-forwarded-for'), '10.0.0.1');
assert.equal(forwarded.get('cf-connecting-ip'), '203.0.113.99');

process.env.RYBBIT_LAN_URL = 'http://127.0.0.1:9';
void proxyToRybbit('/api/script.js', new Request('http://localhost/api/rybbit/script.js'))
  .then(async (failedScript) => {
    assert.equal(failedScript.status, 200);
    assert.match(await failedScript.text(), /rybbit unavailable/);
    console.log('lib/analytics/rybbit-proxy.test.ts: ok');
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });