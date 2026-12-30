import assert from 'node:assert/strict';
import {
  assertSafeResolvedHost,
  resolveHostForSafeFetch,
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

async function run() {
  const resolved = await resolveHostForSafeFetch('2a00:ed80:1::9');
  assert.equal(resolved.ok, true);
  console.log('lib/admin/fetch/safe-url.test.ts: ok');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});