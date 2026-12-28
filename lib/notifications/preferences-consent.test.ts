import assert from 'node:assert/strict';
import {
  applyNotificationEmailOptInFromPayload,
  MIN_SIDE_VARSLER_DEFAULT_POST_BODY,
  NOTIFICATION_MODAL_DEFAULT_POST_BODY,
} from './preferences-consent';
import { NOTIFICATION_EMAIL_OPT_IN_COLUMN } from './filters';

const free = { subscription_tier: 'free' };
const prevPaused = process.env.FM_STEMME_PLUS_PAUSED;
process.env.FM_STEMME_PLUS_PAUSED = '1';

function apply(payload: Record<string, unknown>) {
  const update: Record<string, unknown> = {};
  return {
    result: applyNotificationEmailOptInFromPayload({
      payload,
      update,
      subscription: free,
    }),
    update,
  };
}

const minSideDefault = apply({ ...MIN_SIDE_VARSLER_DEFAULT_POST_BODY });
assert.equal(minSideDefault.result.consentTouched, false);
assert.equal(NOTIFICATION_EMAIL_OPT_IN_COLUMN in minSideDefault.update, false);

const modalDefault = apply({ ...NOTIFICATION_MODAL_DEFAULT_POST_BODY });
assert.equal(modalDefault.result.consentTouched, false);

const pushOnly = apply({
  ...NOTIFICATION_MODAL_DEFAULT_POST_BODY,
  channel_push: false,
});
assert.equal(pushOnly.result.consentTouched, false);

const optIn = apply({ notification_email_opt_in: true });
assert.equal(optIn.result.consentTouched, true);
assert.equal(optIn.result.requestedOptIn, true);
assert.equal(optIn.update.notification_email_opt_in, true);

const optOut = apply({ notification_email_opt_in: false });
assert.equal(optOut.result.consentTouched, true);
assert.equal(optOut.update.notification_email_opt_in, false);

process.env.FM_STEMME_PLUS_PAUSED = '0';
assert.equal(apply({ notification_email_opt_in: true }).result.consentTouched, false);

if (prevPaused === undefined) {
  delete process.env.FM_STEMME_PLUS_PAUSED;
} else {
  process.env.FM_STEMME_PLUS_PAUSED = prevPaused;
}

console.log('lib/notifications/preferences-consent.test.ts: ok');