import assert from 'node:assert/strict';
import { validateAllowedShareUrl } from '@/lib/share/allowed-share-url';

assert.equal(
  validateAllowedShareUrl('https://www.folkets-meninger.no/dashboard/sak/1').ok,
  true,
);
assert.equal(
  validateAllowedShareUrl('https://folkets-meninger.no/blogg/eksempel').ok,
  true,
);
assert.equal(validateAllowedShareUrl('http://www.folkets-meninger.no/').ok, false);
assert.equal(validateAllowedShareUrl('https://evil.com/dashboard/sak/1').ok, false);
assert.equal(validateAllowedShareUrl('https://www.folkets-meninger.no@evil.com/').ok, false);
assert.equal(validateAllowedShareUrl('').ok, false);

console.log('lib/share/allowed-share-url.test.ts: ok');