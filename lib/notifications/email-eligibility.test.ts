import assert from 'node:assert/strict';
import {
  readNotificationEmailOptIn,
  snapshotEmailPrefs,
  userEligibleForDigestEmail,
  userEligibleForNotificationEmail,
  V2_DEFAULT_EMAIL_ROW,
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

assert.equal(userEligibleForNotificationEmail(free, legacyRealtime), false);

const legacyRealtimeOptIn = snapshotEmailPrefs({
  emailEnabled: true,
  hasV2: false,
  row: { notification_email_opt_in: true, email_frequency_by_channel: { categories: 'realtime', labels: 'daily' } },
  emailFrequencyByChannel: { categories: 'realtime', labels: 'daily' },
});

assert.equal(userEligibleForNotificationEmail(free, legacyRealtimeOptIn), true);
assert.equal(readNotificationEmailOptIn({ notification_email_opt_in: false }), false);

const v2DefaultRow = snapshotEmailPrefs({
  emailEnabled: true,
  hasV2: true,
  row: { ...V2_DEFAULT_EMAIL_ROW, notification_email_opt_in: false },
  emailFrequencyByChannel: {},
});

assert.equal(userEligibleForDigestEmail(free, v2DefaultRow), false);
assert.equal(userEligibleForNotificationEmail(free, v2DefaultRow), false);

const v2OptIn = snapshotEmailPrefs({
  emailEnabled: true,
  hasV2: true,
  row: {
    ...V2_DEFAULT_EMAIL_ROW,
    notification_email_opt_in: true,
    email_enabled: true,
    channel_email: true,
    frequency: 'daily',
  },
  emailFrequencyByChannel: {},
});

assert.equal(userEligibleForDigestEmail(free, v2OptIn), true);
assert.equal(userEligibleForNotificationEmail(free, v2OptIn), false);

const v2RealtimeOptIn = snapshotEmailPrefs({
  emailEnabled: true,
  hasV2: true,
  row: {
    ...V2_DEFAULT_EMAIL_ROW,
    notification_email_opt_in: true,
    email_enabled: true,
    channel_email: true,
    frequency: 'realtime',
  },
  emailFrequencyByChannel: { categories: 'realtime', labels: 'daily' },
});
assert.equal(userEligibleForNotificationEmail(free, v2RealtimeOptIn), true);
assert.equal(userEligibleForNotificationEmail(plus, v2RealtimeOptIn), true);

const v2WeeklyOptIn = snapshotEmailPrefs({
  emailEnabled: true,
  hasV2: true,
  row: {
    channel_email: true,
    frequency: 'weekly',
    notification_email_opt_in: true,
    email_enabled: true,
  },
  emailFrequencyByChannel: {},
});

assert.equal(userEligibleForDigestEmail(free, v2WeeklyOptIn), true);

process.env.FM_STEMME_PLUS_PAUSED = '0';
assert.equal(userEligibleForNotificationEmail(free, legacyRealtime), false);

if (prevPaused === undefined) {
  delete process.env.FM_STEMME_PLUS_PAUSED;
} else {
  process.env.FM_STEMME_PLUS_PAUSED = prevPaused;
}

console.log('lib/notifications/email-eligibility.test.ts: ok');