import assert from 'node:assert/strict';
import {
  snapshotEmailPrefs,
  userEligibleForDigestEmail,
  userEligibleForNotificationEmail,
} from './email-eligibility';

const free = { subscription_tier: 'free' };
const plus = {
  subscription_tier: 'stemme_plus',
  subscription_status: 'active',
  subscription_period_end: '2099-01-01T00:00:00.000Z',
};

const prevPaused = process.env.FM_STEMME_PLUS_PAUSED;
process.env.FM_STEMME_PLUS_PAUSED = '1';

const legacyDailyOnly = snapshotEmailPrefs({
  emailEnabled: true,
  hasV2: false,
  row: null,
  emailFrequencyByChannel: { categories: 'daily', labels: 'daily' },
});

assert.equal(userEligibleForNotificationEmail(free, legacyDailyOnly), false);
assert.equal(userEligibleForDigestEmail(free, legacyDailyOnly), false);

const legacyRealtime = snapshotEmailPrefs({
  emailEnabled: true,
  hasV2: false,
  row: null,
  emailFrequencyByChannel: { categories: 'realtime', labels: 'daily' },
});

assert.equal(userEligibleForNotificationEmail(free, legacyRealtime), true);

const v2OptIn = snapshotEmailPrefs({
  emailEnabled: true,
  hasV2: true,
  row: {
    channel_email: true,
    frequency: 'daily',
    channel_in_app: true,
    channel_push: true,
  },
  emailFrequencyByChannel: {},
});

assert.equal(userEligibleForDigestEmail(free, v2OptIn), true);
assert.equal(userEligibleForNotificationEmail(plus, v2OptIn), true);

process.env.FM_STEMME_PLUS_PAUSED = '0';
assert.equal(userEligibleForNotificationEmail(free, legacyRealtime), false);

if (prevPaused === undefined) {
  delete process.env.FM_STEMME_PLUS_PAUSED;
} else {
  process.env.FM_STEMME_PLUS_PAUSED = prevPaused;
}

console.log('lib/notifications/email-eligibility.test.ts: ok');