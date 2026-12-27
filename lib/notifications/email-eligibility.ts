import {
  normalizeNotificationPreferences,
  NOTIFICATION_EMAIL_OPT_IN_COLUMN,
  type NotificationPreferencesV2,
} from '@/lib/notifications/filters';
import { normalizeEmailFrequencyByChannel } from '@/lib/notifications/preferences';
import type { NotificationChannel, NotificationFrequency } from '@/lib/notifications/channels';
import { isStemmePlusProductPaused } from '@/lib/product/flags';
import { isStemmePlusActive, type UserSubscriptionRow } from '@/lib/stemme-plus/tier';

export type NotificationEmailPrefsSnapshot = {
  emailEnabled: boolean;
  hasV2: boolean;
  row: Record<string, unknown> | null;
  legacyFreqByChannel: Record<NotificationChannel, NotificationFrequency>;
};

/** v2 migration defaults — not treated as explicit e-mail opt-in. */
export const V2_DEFAULT_EMAIL_ROW: Record<string, unknown> = {
  channel_email: true,
  frequency: 'weekly',
};

function legacyHasRealtimeOptIn(
  frequencies: Record<NotificationChannel, NotificationFrequency>,
): boolean {
  return Object.values(frequencies).some((frequency) => frequency === 'realtime');
}

export function readNotificationEmailOptIn(row: Record<string, unknown> | null | undefined): boolean {
  if (!row) return false;
  return row[NOTIFICATION_EMAIL_OPT_IN_COLUMN] === true;
}

function nonSubscriberRequiresExplicitOptIn(
  subscription: UserSubscriptionRow | null | undefined,
  prefs: NotificationEmailPrefsSnapshot,
): boolean {
  if (isStemmePlusActive(subscription)) return false;
  if (!isStemmePlusProductPaused()) return true;
  return !readNotificationEmailOptIn(prefs.row);
}

/**
 * Whether the user may receive notification e-mail at send time.
 * Paused product: logged-in non-subscribers only after explicit opt-in (not DB defaults).
 */
export function userEligibleForNotificationEmail(
  subscription: UserSubscriptionRow | null | undefined,
  prefs: NotificationEmailPrefsSnapshot,
): boolean {
  if (!prefs.emailEnabled) return false;
  if (isStemmePlusActive(subscription)) return true;
  if (!isStemmePlusProductPaused()) return false;
  if (nonSubscriberRequiresExplicitOptIn(subscription, prefs)) return false;

  if (prefs.hasV2 && prefs.row) {
    const v2 = normalizeNotificationPreferences(prefs.row, true);
    if (!v2.channel_email) return false;
    return v2.frequency === 'realtime' || v2.frequency === 'daily';
  }

  return legacyHasRealtimeOptIn(prefs.legacyFreqByChannel);
}

export function userEligibleForDigestEmail(
  subscription: UserSubscriptionRow | null | undefined,
  prefs: NotificationEmailPrefsSnapshot,
): boolean {
  if (!prefs.emailEnabled) return false;
  if (isStemmePlusActive(subscription)) return true;
  if (!isStemmePlusProductPaused()) return false;
  if (nonSubscriberRequiresExplicitOptIn(subscription, prefs)) return false;

  if (!prefs.hasV2 || !prefs.row) return false;

  const v2 = normalizeNotificationPreferences(prefs.row, true);
  return v2.channel_email;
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
    legacyFreqByChannel: normalizeEmailFrequencyByChannel(args.emailFrequencyByChannel ?? null),
  };
}

export function digestV2PrefsForUser(
  row: Record<string, unknown>,
): NotificationPreferencesV2 {
  return normalizeNotificationPreferences(row, true);
}

/** True when a saved preferences POST should mark explicit e-mail opt-in. */
export function shouldMarkNotificationEmailOptIn(payload: Record<string, unknown>): boolean {
  if (payload.email_enabled === false) return false;
  if (payload.email_enabled === true) return true;
  if (payload.channel_email === true) return true;
  if (
    payload.frequency === 'realtime' ||
    payload.frequency === 'daily' ||
    payload.frequency === 'weekly'
  ) {
    return true;
  }
  if (payload.email_frequency_by_channel && typeof payload.email_frequency_by_channel === 'object') {
    const freqs = normalizeEmailFrequencyByChannel(
      payload.email_frequency_by_channel as Record<string, unknown>,
    );
    return Object.values(freqs).some(
      (frequency) => frequency === 'realtime' || frequency === 'daily' || frequency === 'weekly',
    );
  }
  return false;
}