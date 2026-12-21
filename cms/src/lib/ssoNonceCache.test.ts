import assert from 'node:assert/strict';
import { SsoNonceCache } from './ssoNonceCache';

const now = 1_000_000;
const cache = new SsoNonceCache(() => now);

assert.equal(cache.consume('a', 2000), true);
assert.equal(cache.consume('a', 2000), false);
assert.equal(cache.size(), 1);

console.log('cms/src/lib/ssoNonceCache.test.ts ok');