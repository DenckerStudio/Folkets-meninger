import assert from 'node:assert/strict';
import {
  buildPreferencesUpdateFromPost,
  resolveCanonicalEmailFrequency,
  resolveNotificationEmailDeliveryState,
  readStoredNotificationEmailRow,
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

function postMerge(
  payload: Record<string, unknown>,
  row: Record<string, unknown>,
  subscription = free,
) {
  const { update } = buildPreferencesUpdateFromPost({
    payload,
    current: row,
    subscription,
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
assert.equal(row.frequency, 'weekly');

row = postMerge(
  {
    notification_email_opt_in: true,
    email_frequency_by_channel: { categories: 'realtime', labels: 'daily' },
  },
  row,
);
assert.equal(row.frequency, 'realtime');

// Min side: explicit opt-in is persisted from POST (not inferred afterward).
let pausedFreeRow: Record<string, unknown> = {
  email_enabled: true,
  channel_email: true,
  frequency: 'daily',
  notification_email_opt_in: false,
  email_frequency_by_channel: { categories: 'daily', labels: 'daily' },
};
pausedFreeRow = postMerge(
  { notification_email_opt_in: true, email_enabled: true },
  pausedFreeRow,
);
assert.equal(pausedFreeRow.notification_email_opt_in, true);
assert.equal(pausedFreeRow.email_enabled, true);
assert.equal(pausedFreeRow.channel_email, true);

let delivery = resolveNotificationEmailDeliveryState({
  row: pausedFreeRow,
  subscription: free,
  fullEntitlements: true,
  hasV2: true,
});
assert.equal(delivery.eligibleDigestEmail, true);
assert.equal(delivery.eligibleRealtimeEmail, false);

// Min side: daily → weekly via unified `frequency` (not fastest legacy channel).
pausedFreeRow = postMerge({ frequency: 'weekly' }, pausedFreeRow);
assert.equal(pausedFreeRow.frequency, 'weekly');
assert.equal(
  (pausedFreeRow.email_frequency_by_channel as { categories: string }).categories,
  'weekly',
);
assert.equal((pausedFreeRow.email_frequency_by_channel as { labels: string }).labels, 'weekly');

pausedFreeRow = postMerge({ notification_email_opt_in: false }, pausedFreeRow);
const optedOut = resolveNotificationEmailDeliveryState({
  row: pausedFreeRow,
  subscription: free,
  fullEntitlements: true,
  hasV2: true,
});
assert.equal(optedOut.eligibleDigestEmail, false);
assert.equal(optedOut.eligibleRealtimeEmail, false);

row = postMerge({ frequency: 'daily' }, row);
assert.equal(row.frequency, 'daily');
assert.equal((row.email_frequency_by_channel as { categories: string }).categories, 'daily');

let plusRow: Record<string, unknown> = {
  email_enabled: true,
  channel_email: true,
  frequency: 'weekly',
  notification_email_opt_in: false,
  email_frequency_by_channel: { categories: 'daily', labels: 'daily' },
};
plusRow = postMerge({ channel_in_app: false }, plusRow, plus);
assert.equal(plusRow.frequency, 'weekly');

const canonical = resolveCanonicalEmailFrequency({
  stored: readStoredNotificationEmailRow({ row: plusRow, fullEntitlements: true }),
  hasV2: true,
});
assert.equal(canonical, 'weekly');

const plusDelivery = resolveNotificationEmailDeliveryState({
  row: plusRow,
  subscription: plus,
  fullEntitlements: true,
  hasV2: true,
});
assert.equal(plusDelivery.eligibleRealtimeEmail, false);

plusRow = postMerge({ frequency: 'realtime' }, plusRow, plus);
const plusRealtime = resolveNotificationEmailDeliveryState({
  row: plusRow,
  subscription: plus,
  fullEntitlements: true,
  hasV2: true,
});
assert.equal(plusRealtime.eligibleRealtimeEmail, true);
assert.equal(plusRealtime.ui.frequency, 'realtime');
assert.equal(plusRealtime.ui.email_frequency_by_channel.categories, 'realtime');

const snap = snapshotEmailPrefs({
  emailEnabled: true,
  hasV2: true,
  row,
  emailFrequencyByChannel: row.email_frequency_by_channel as Record<string, unknown>,
});
assert.equal(userEligibleForDigestEmail(free, snap), true);

process.env.FM_STEMME_PLUS_PAUSED = '0';

if (prevPaused === undefined) {
  delete process.env.FM_STEMME_PLUS_PAUSED;
} else {
  process.env.FM_STEMME_PLUS_PAUSED = prevPaused;
}

console.log('lib/notifications/email-delivery-state.test.ts: ok');