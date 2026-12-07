import assert from 'node:assert/strict';
import { isAnalyticsEnabled, isUmamiEnabled } from '@/lib/analytics/flags';

process.env.NEXT_PUBLIC_ANALYTICS_ENABLED = 'true';
process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID = 'test-id';
process.env.UMAMI_INTERNAL_URL = 'http://umami.internal:3000';
delete process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL;

assert.equal(isAnalyticsEnabled(), true);
assert.equal(isUmamiEnabled(), true);

delete process.env.UMAMI_INTERNAL_URL;
assert.equal(isUmamiEnabled(), false);

delete process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID;
process.env.UMAMI_INTERNAL_URL = 'http://umami.internal:3000';
assert.equal(isUmamiEnabled(), false);

console.log('lib/analytics/flags.test.ts ok');