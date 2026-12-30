import assert from 'node:assert/strict';
import { normalizeSignupAttributionPayload } from './signup-attribution';

assert.equal(
  normalizeSignupAttributionPayload({
    referral_source: 'search',
    fylke_code: '03',
    age_group: '18-24',
  })?.referral_source,
  'search',
);

assert.equal(
  normalizeSignupAttributionPayload({ referral_source: 'other', referral_other: '  Podcast  ' })
    ?.referral_other,
  'Podcast',
);

assert.equal(normalizeSignupAttributionPayload({ referral_source: 'news' })?.referral_other, null);

assert.equal(normalizeSignupAttributionPayload({}), null);

console.log('signup-attribution.test.ts: ok');