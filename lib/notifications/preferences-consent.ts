import { NOTIFICATION_EMAIL_OPT_IN_COLUMN } from '@/lib/notifications/filters';
import { isStemmePlusProductPaused } from '@/lib/product/flags';
import { isStemmePlusActive, type UserSubscriptionRow } from '@/lib/stemme-plus/tier';
import { readNotificationEmailOptIn } from '@/lib/notifications/email-eligibility';

export type EmailOptInApplyResult = {
  /** User sent an explicit opt-in/out flag in the POST body. */
  consentTouched: boolean;
  /** Requested opt-in value when consentTouched. */
  requestedOptIn?: boolean;
};

/** Apply e-mail consent only from `notification_email_opt_in` in the payload (never infer). */
export function applyNotificationEmailOptInFromPayload(args: {
  payload: Record<string, unknown>;
  update: Record<string, unknown>;
  subscription: UserSubscriptionRow | null | undefined;
}): EmailOptInApplyResult {
  if (isStemmePlusActive(args.subscription)) {
    return { consentTouched: false };
  }
  if (!isStemmePlusProductPaused()) {
    return { consentTouched: false };
  }
  if (!(NOTIFICATION_EMAIL_OPT_IN_COLUMN in args.payload)) {
    return { consentTouched: false };
  }
  const value = args.payload[NOTIFICATION_EMAIL_OPT_IN_COLUMN];
  if (typeof value !== 'boolean') {
    return { consentTouched: false };
  }
  args.update[NOTIFICATION_EMAIL_OPT_IN_COLUMN] = value;
  return { consentTouched: true, requestedOptIn: value };
}

/** Values the UI should show for e-post (paused free users: off until explicit opt-in). */
export function effectiveNotificationEmailDisplay(args: {
  row: Record<string, unknown> | null;
  subscription: UserSubscriptionRow | null | undefined;
  rawEmailEnabled: boolean;
  channelEmail: boolean;
}): {
  notification_email_opt_in: boolean;
  email_enabled: boolean;
  channel_email: boolean;
} {
  const optIn = readNotificationEmailOptIn(args.row);
  if (isStemmePlusActive(args.subscription) || !isStemmePlusProductPaused()) {
    return {
      notification_email_opt_in: optIn,
      email_enabled: args.rawEmailEnabled,
      channel_email: args.channelEmail,
    };
  }
  return {
    notification_email_opt_in: optIn,
    email_enabled: optIn && args.rawEmailEnabled,
    channel_email: optIn && args.channelEmail,
  };
}

/** Default POST bodies from varsel UIs (no consent field). */
export const MIN_SIDE_VARSLER_DEFAULT_POST_BODY = {
  email_enabled: true,
  email_frequency_by_channel: {
    categories: 'daily',
    labels: 'daily',
  },
} as const;

export const NOTIFICATION_MODAL_DEFAULT_POST_BODY = {
  skip_finished: true,
  max_case_age_days: 30,
  enabled_types: ['new_case', 'reply_to_opinion', 'vote_open_close', 'hearing_deadline'],
  only_followed: false,
  channel_in_app: true,
  channel_push: true,
  channel_email: false,
  frequency: 'weekly',
} as const;