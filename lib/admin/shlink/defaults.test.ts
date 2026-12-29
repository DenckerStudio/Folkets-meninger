import assert from 'node:assert/strict';
import {
  DEFAULT_SHLINK_BASE_URL,
  isKnownShlinkShortUrl,
  isKnownShlinkShortUrlHost,
  LEGACY_SHLINK_BASE_URL,
} from '@/lib/admin/shlink/defaults';

assert.equal(DEFAULT_SHLINK_BASE_URL, 'https://lenke.folkets-meninger.no');
assert.equal(LEGACY_SHLINK_BASE_URL, 'https://lenke.heyklever.app');

assert.ok(isKnownShlinkShortUrlHost('lenke.folkets-meninger.no'));
assert.ok(isKnownShlinkShortUrlHost('LENKE.HEYKLEVER.APP'));
assert.ok(!isKnownShlinkShortUrlHost('evil.example'));

assert.ok(isKnownShlinkShortUrl('https://lenke.folkets-meninger.no/abc'));
assert.ok(isKnownShlinkShortUrl('https://lenke.heyklever.app/legacy'));
assert.ok(!isKnownShlinkShortUrl('https://www.folkets-meninger.no/'));

console.log('lib/admin/shlink/defaults.test.ts: ok');