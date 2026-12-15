import assert from 'node:assert/strict';
import {
  STANCE_AGGREGATE_THRESHOLD_NOTICE,
  STANCE_PRIVACY_BASE,
  shouldShowStanceAggregateThresholdNotice,
} from '@/lib/copy/stance-privacy';
import { LANDING_HERO_CARD_COPY } from '@/lib/landing/homepage-copy';

assert.equal(shouldShowStanceAggregateThresholdNotice(0), true);
assert.equal(shouldShowStanceAggregateThresholdNotice(4), true);
assert.equal(shouldShowStanceAggregateThresholdNotice(5), false);
assert.equal(shouldShowStanceAggregateThresholdNotice(12), false);

assert.match(STANCE_AGGREGATE_THRESHOLD_NOTICE, /minst 5/);
assert.doesNotMatch(STANCE_PRIVACY_BASE, /minst 5/);
assert.doesNotMatch(LANDING_HERO_CARD_COPY, /minst 5/);
assert.equal(
  LANDING_HERO_CARD_COPY,
  'Si din mening om sakene Stortinget behandler. Holdningene dine lagres på kontoen din og vises aldri med navn.',
);

console.log('lib/copy/stance-aggregate-notice.test.ts: ok');