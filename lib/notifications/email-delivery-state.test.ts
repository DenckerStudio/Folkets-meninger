import assert from 'node:assert/strict';
import {
  buildPreferencesUpdateFromPost,
  resolveNotificationEmailDeliveryState,
} from './email-delivery-state';
import {
  MIN_SIDE_VARSLER_DEFAULT_POST_BODY,
  NOTIFICATION_MODAL_DEFAULT_POST_BODY,
} from './preferences-consent';
import { applyNotificationEmailOptInFromPayload } from './preferences-consent';
import { snapshotEmailPrefs, userEligibleForDigestEmail, userEligibleForNotificationEmail } from './email-eligibility';

const free = { subscription_tier: 'free' };
const plus = {
  subscription_tier: 'stemme_plus',
  subscription_status: 'active',
  subscription_period_end: '2099-01-01T00:00:00.000Z',
};

const prevPaused = process.env.FM_STEMME_PLUS_PAUSED;
process.env.FM_STEMME_PLUS_PAUSED = '1';

function mergeRow(row: Record<string, unknown>, update: Record<string, unknown>) {
  return { ...row, ...update };
}

function postMerge(payload: Record<string, unknown>, row: Record<string, unknown>) {
  const { update } = buildPreferencesUpdateFromPost({
    payload,
    current: row,
    subscription: free,
    hasV2: true,
    fullEntitlements: true,
    userId: 'user-1',
  });
  return mergeRow(row, update);
}

const modalDefaults = applyNotificationEmailOptInFromPayload({
  payload: { ...NOTIFICATION_MODAL_DEFAULT_POST_BODY },
  update: {},
  subscription: free,
});
assert.equal(modalDefaults.consentTouched, false);

const minSideDefaults = applyNotificationEmailOptInFromPayload({
  payload: { ...MIN_SIDE_VARSLER_DEFAULT_POST_BODY },
  update: {},
  subscription: free,
});
assert.equal(minSideDefaults.consentTouched, false);

let row: Record<string, unknown> = {
  email_enabled: true,
  channel_email: true,
  frequency: 'weekly',
  notification_email_opt_in: false,
  channel_in_app: true,
  channel_push: true,
  email_frequency_by_channel: { categories: 'daily', labels: 'daily' },
};

row = postMerge({ channel_in_app: false, channel_push: true }, row);
assert.equal(row.channel_email, true);
assert.equal(row.notification_email_opt_in, false);

row = postMerge(
  {
    notification_email_opt_in: true,
    email_frequency_by_channel: { categories: 'realtime', labels: 'daily' },
  },
  row,
);
assert.equal(row.notification_email_opt_in, true);
assert.equal(row.email_enabled, true);
assert.equal(row.channel_email, true);
assert.equal(row.frequency, 'realtime');

let delivery = resolveNotificationEmailDeliveryState({
  row,
  subscription: free,
  fullEntitlements: true,
});
assert.equal(delivery.eligibleDigestEmail, true);
assert.equal(delivery.eligibleRealtimeEmail, true);

const snap = snapshotEmailPrefs({
  emailEnabled: true,
  hasV2: true,
  row,
  emailFrequencyByChannel: row.email_frequency_by_channel as Record<string, unknown>,
});
assert.equal(userEligibleForDigestEmail(free, snap), true);
assert.equal(userEligibleForNotificationEmail(free, snap), true);

row = postMerge({ notification_email_opt_in: false }, row);
delivery = resolveNotificationEmailDeliveryState({
  row,
  subscription: free,
  fullEntitlements: true,
});
assert.equal(delivery.eligibleDigestEmail, false);
assert.equal(userEligibleForDigestEmail(free, { ...snap, row }), false);

row = postMerge({ notification_email_opt_in: true, channel_email: true, frequency: 'weekly' }, row);
row = postMerge({ notification_email_opt_in: false }, row);
assert.equal(row.channel_email, false);
assert.equal(row.email_enabled, false);

const plusRow = {
  email_enabled: true,
  channel_email: true,
  frequency: 'weekly',
  notification_email_opt_in: false,
  email_frequency_by_channel: { categories: 'weekly', labels: 'weekly' },
};
const plusDelivery = resolveNotificationEmailDeliveryState({
  row: plusRow,
  subscription: plus,
  fullEntitlements: true,
});
assert.equal(plusDelivery.eligibleDigestEmail, true);

process.env.FM_STEMME_PLUS_PAUSED = '0';

if (prevPaused === undefined) {
  delete process.env.FM_STEMME_PLUS_PAUSED;
} else {
  process.env.FM_STEMME_PLUS_PAUSED = prevPaused;
}

console.log('lib/notifications/email-delivery-state.test.ts: ok');