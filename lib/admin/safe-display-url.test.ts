import assert from 'node:assert/strict';
import { adminSafeDisplayUrl } from '@/lib/admin/safe-display-url';

assert.equal(
  adminSafeDisplayUrl('https://www.folkets-meninger.no/blogg'),
  'https://www.folkets-meninger.no/blogg',
);
assert.equal(adminSafeDisplayUrl('http://example.com/path'), 'http://example.com/path');
assert.equal(adminSafeDisplayUrl('/dashboard/saker'), null);
assert.equal(adminSafeDisplayUrl('/\\evil.example'), null);
assert.equal(adminSafeDisplayUrl('javascript:alert(1)'), null);
assert.equal(adminSafeDisplayUrl('//evil.example'), null);
assert.equal(adminSafeDisplayUrl('data:text/html,x'), null);
assert.equal(adminSafeDisplayUrl('https://ok.com/\n/evil'), null);

console.log('lib/admin/safe-display-url.test.ts: ok');