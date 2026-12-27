import {
  normalizeNotificationPreferences,
  type NotificationPreferencesV2,
} from '@/lib/notifications/filters';
import { normalizeEmailFrequencyByChannel } from '@/lib/notifications/preferences';
import { isStemmePlusProductPaused } from '@/lib/product/flags';
import { isStemmePlusActive, type UserSubscriptionRow } from '@/lib/stemme-plus/tier';
import {
  resolveNotificationEmailDeliveryState,
  readNotificationEmailOptIn,
} from '@/lib/notifications/email-delivery-state';

export { readNotificationEmailOptIn } from '@/lib/notifications/email-delivery-state';

export type NotificationEmailPrefsSnapshot = {
  emailEnabled: boolean;
  hasV2: boolean;
  row: Record<string, unknown> | null;
  emailFrequencyByChannel?: Record<string, unknown> | null;
};

/** v2 migration defaults — not treated as explicit e-mail opt-in. */
export const V2_DEFAULT_EMAIL_ROW: Record<string, unknown> = {
  channel_email: true,
  frequency: 'weekly',
};

function deliveryStateFromSnapshot(
  subscription: UserSubscriptionRow | null | undefined,
  prefs: NotificationEmailPrefsSnapshot,
) {
  const fullEntitlements = isStemmePlusActive(subscription) || isStemmePlusProductPaused();
  const row =
    prefs.row && prefs.emailFrequencyByChannel
      ? { ...prefs.row, email_frequency_by_channel: prefs.emailFrequencyByChannel }
      : prefs.row;
  return resolveNotificationEmailDeliveryState({
    row,
    subscription,
    fullEntitlements,
    hasV2: prefs.hasV2,
  });
}

export function userEligibleForNotificationEmail(
  subscription: UserSubscriptionRow | null | undefined,
  prefs: NotificationEmailPrefsSnapshot,
): boolean {
  return deliveryStateFromSnapshot(subscription, prefs).eligibleRealtimeEmail;
}

export function userEligibleForDigestEmail(
  subscription: UserSubscriptionRow | null | undefined,
  prefs: NotificationEmailPrefsSnapshot,
): boolean {
  if (!prefs.hasV2) return false;
  return deliveryStateFromSnapshot(subscription, prefs).eligibleDigestEmail;
}

export function snapshotEmailPrefs(args: {
  emailEnabled: boolean;
  hasV2: boolean;
  row: Record<string, unknown> | null;
  emailFrequencyByChannel?: Record<string, unknown> | null;
}): NotificationEmailPrefsSnapshot {
  return {
    emailEnabled: args.emailEnabled,
    hasV2: args.hasV2,
    row: args.row,
    emailFrequencyByChannel: args.emailFrequencyByChannel,
  };
}

export function digestV2PrefsForUser(row: Record<string, unknown>): NotificationPreferencesV2 {
  return normalizeNotificationPreferences(row, true);
}