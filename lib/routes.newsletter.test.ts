import assert from 'node:assert/strict';
import { isMarketingPath, routes } from './routes';

assert.equal(isMarketingPath(routes.newsletter), true);
assert.equal(isMarketingPath(routes.newsletterConfirmed), true);
assert.equal(isMarketingPath(routes.newsletterUnsubscribed), true);
assert.equal(isMarketingPath(routes.newsletterInvalid), true);

console.log('lib/routes.newsletter.test.ts: ok');