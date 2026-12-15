import assert from 'node:assert/strict';
import { DEFAULT_FRESHNESS_CONFIG, resolveFreshnessConfig } from '@/lib/freshness/config';
import {
  collectExternalSignalActivityDates,
  collectExternalSignalPublishedDates,
  DEFAULT_FRESHNESS_EXTERNAL_SIGNAL_KINDS,
} from '@/lib/freshness/external-signals';

const kinds = DEFAULT_FRESHNESS_CONFIG.externalSignalKinds;

assert.deepEqual(kinds, DEFAULT_FRESHNESS_EXTERNAL_SIGNAL_KINDS);
assert.equal(kinds.includes('rss_headline' as (typeof kinds)[number]), false);

const activityDates = collectExternalSignalActivityDates(
  [
    {
      kind: 'rss_headline',
      published_at: '2026-12-14T10:00:00+00:00',
      deadline_at: null,
    },
    {
      kind: 'regjeringen_horing',
      published_at: '2026-12-01T10:00:00+00:00',
      deadline_at: '2026-12-20T10:00:00+00:00',
    },
  ],
  kinds,
);
assert.equal(activityDates.length, 2);
assert.equal(activityDates.includes('2026-12-14T10:00:00+00:00'), false);

const published = collectExternalSignalPublishedDates(
  [
    { kind: 'rss_headline', published_at: '2026-12-14T10:00:00+00:00' },
    { kind: 'stortinget_kalender', published_at: '2026-12-10T10:00:00+00:00' },
  ],
  kinds,
);
assert.deepEqual(published, ['2026-12-10T10:00:00+00:00']);

const override = resolveFreshnessConfig({
  externalSignalKinds: ['stortinget_kalender'],
});
assert.deepEqual(override.externalSignalKinds, ['stortinget_kalender']);

console.log('lib/freshness/external-signals.test.ts ok');