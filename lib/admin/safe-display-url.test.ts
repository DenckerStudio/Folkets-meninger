import assert from 'node:assert/strict';
import { adminSafeDisplayUrl } from '@/lib/admin/safe-display-url';

assert.deepEqual(adminSafeDisplayUrl('/dashboard/saker'), { href: '/dashboard/saker', external: false });
assert.deepEqual(adminSafeDisplayUrl('https://www.folkets-meninger.no/blogg'), {
  href: 'https://www.folkets-meninger.no/blogg',
  external: true,
});
assert.equal(adminSafeDisplayUrl('javascript:alert(1)'), null);
assert.equal(adminSafeDisplayUrl('//evil.example'), null);
assert.equal(adminSafeDisplayUrl('data:text/html,x'), null);

console.log('lib/admin/safe-display-url.test.ts: ok');