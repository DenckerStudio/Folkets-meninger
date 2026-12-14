import assert from 'node:assert/strict';
import { isMarketingPath, routes } from '@/lib/routes';

assert.equal(routes.faq, '/faq');
assert.equal(isMarketingPath(routes.faq), true);

console.log('lib/routes.faq.test.ts ok');