import assert from 'node:assert/strict';
import { isTrustDocNavActive } from '@/lib/trust/trust-doc-nav';
import { routes } from '@/lib/routes';

assert.equal(isTrustDocNavActive('/personvern', routes.personvern), true);
assert.equal(isTrustDocNavActive('/faq', routes.faq), true);
assert.equal(isTrustDocNavActive('/personvern', routes.faq), false);
assert.equal(isTrustDocNavActive('/om/metode', routes.omMetode), true);

console.log('lib/trust/trust-doc-nav.test.ts ok');