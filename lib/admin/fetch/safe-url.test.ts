import assert from 'node:assert/strict';
import {
  assertSafeResolvedHost,
  resolveHostForSafeFetch,
  setSafeFetchDnsLookupForTests,
} from '@/lib/admin/fetch/safe-url';

const pub = assertSafeResolvedHost('2a00:ed80:1::9');
assert.equal(pub.ok, true);
if (pub.ok) {
  assert.ok(pub.url.href.startsWith('https://[2a00:ed80:1::9]/'));
}

assert.equal(assertSafeResolvedHost('85.88.67.9').ok, true);
assert.equal(assertSafeResolvedHost('127.0.0.1').ok, false);
assert.equal(assertSafeResolvedHost('::1').ok, false);

const mappedPrivate = assertSafeResolvedHost('::ffff:127.0.0.1');
assert.equal(mappedPrivate.ok, false);

assert.equal(assertSafeResolvedHost('www.stortinget.no').ok, true);
assert.equal(assertSafeResolvedHost('example.com').ok, true);

async function run() {
  const resolved = await resolveHostForSafeFetch('2a00:ed80:1::9');
  assert.equal(resolved.ok, true);

  setSafeFetchDnsLookupForTests(async () => [
    { address: '93.184.216.34', family: 4 },
    { address: '2606:2800:220:1:248:1893:25c8:1946', family: 6 },
  ]);
  const publicHost = await resolveHostForSafeFetch('www.example.test');
  assert.equal(publicHost.ok, true);

  setSafeFetchDnsLookupForTests(async () => [{ address: '127.0.0.1', family: 4 }]);
  const privateHost = await resolveHostForSafeFetch('evil.test');
  assert.equal(privateHost.ok, false);
  if (!privateHost.ok) {
    assert.match(privateHost.reason, /Privat IP/);
  }

  setSafeFetchDnsLookupForTests(null);

  console.log('lib/admin/fetch/safe-url.test.ts: ok');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});