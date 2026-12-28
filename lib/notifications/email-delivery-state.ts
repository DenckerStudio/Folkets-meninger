import type { NotificationChannel, NotificationFrequency } from '@/lib/notifications/channels';
import {
  NOTIFICATION_EMAIL_OPT_IN_COLUMN,
  normalizeNotificationPreferences,
  type NotificationPreferencesV2,
} from '@/lib/notifications/filters';
import { normalizeEmailFrequencyByChannel } from '@/lib/notifications/preferences';
import { isStemmePlusProductPaused } from '@/lib/product/flags';
import { isStemmePlusActive, type UserSubscriptionRow } from '@/lib/stemme-plus/tier';
import {
  applyNotificationEmailOptInFromPayload,
  type EmailOptInApplyResult,
} from '@/lib/notifications/preferences-consent';

export function readNotificationEmailOptIn(row: Record<string, unknown> | null | undefined): boolean {
  if (!row) return false;
  return row[NOTIFICATION_EMAIL_OPT_IN_COLUMN] === true;
}

export type StoredNotificationEmailRow = {
  email_enabled: boolean;
  channel_email: boolean;
  frequency: NotificationFrequency;
  legacyFreqByChannel: Record<NotificationChannel, NotificationFrequency>;
  notification_email_opt_in: boolean;
};

export type NotificationEmailUiState = {
  notification_email_opt_in: boolean;
  email_enabled: boolean;
  channel_email: boolean;
  frequency: NotificationFrequency;
  email_frequency_by_channel: Record<NotificationChannel, NotificationFrequency>;
};

export type NotificationEmailDeliveryState = {
  stored: StoredNotificationEmailRow;
  ui: NotificationEmailUiState;
  canonicalFrequency: NotificationFrequency;
  eligibleRealtimeEmail: boolean;
  eligibleDigestEmail: boolean;
};

const V2_KEYS = [
  'skip_finished',
  'max_case_age_days',
  'enabled_types',
  'only_followed',
  'channel_in_app',
  'channel_push',
  'channel_email',
  'frequency',
] as const;

function frequencyRank(frequency: NotificationFrequency): number {
  if (frequency === 'realtime') return 3;
  if (frequency === 'daily') return 2;
  return 1;
}

export function legacyFrequenciesToV2Frequency(
  frequencies: Record<NotificationChannel, NotificationFrequency>,
): NotificationFrequency {
  let best: NotificationFrequency = 'weekly';
  for (const frequency of Object.values(frequencies)) {
    if (frequencyRank(frequency) > frequencyRank(best)) {
      best = frequency;
    }
  }
  return best;
}

export function v2FrequencyToLegacyChannels(
  frequency: NotificationFrequency,
): Record<NotificationChannel, NotificationFrequency> {
  return { categories: frequency, labels: frequency };
}

export function applyUnifiedEmailFrequencyUpdate(
  update: Record<string, unknown>,
  frequency: NotificationFrequency,
  hasV2: boolean,
): void {
  if (hasV2) {
    update.frequency = frequency;
  }
  update.email_frequency_by_channel = v2FrequencyToLegacyChannels(frequency);
}

export function readStoredNotificationEmailRow(args: {
  row: Record<string, unknown> | null;
  fullEntitlements: boolean;
}): StoredNotificationEmailRow {
  const v2 = normalizeNotificationPreferences(args.row, args.fullEntitlements);
  const legacyFreqByChannel = normalizeEmailFrequencyByChannel(
    (args.row?.email_frequency_by_channel ?? null) as Record<string, unknown> | null,
  );
  return {
    email_enabled: (args.row?.email_enabled as boolean | null | undefined) ?? true,
    channel_email: v2.channel_email,
    frequency: v2.frequency,
    legacyFreqByChannel,
    notification_email_opt_in: readNotificationEmailOptIn(args.row),
  };
}

/** Shared frequency for UI, digest (v2) and realtime delivery. */
export function resolveCanonicalEmailFrequency(args: {
  stored: StoredNotificationEmailRow;
  hasV2: boolean;
}): NotificationFrequency {
  if (!args.hasV2) {
    return legacyFrequenciesToV2Frequency(args.stored.legacyFreqByChannel);
  }
  return args.stored.frequency;
}

/** Single source for UI display and digest/realtime eligibility. */
export function resolveNotificationEmailDeliveryState(args: {
  row: Record<string, unknown> | null;
  subscription: UserSubscriptionRow | null | undefined;
  fullEntitlements: boolean;
  hasV2?: boolean;
}): NotificationEmailDeliveryState {
  const hasV2 = args.hasV2 ?? true;
  const stored = readStoredNotificationEmailRow({
    row: args.row,
    fullEntitlements: args.fullEntitlements,
  });
  const isPlus = isStemmePlusActive(args.subscription);
  const paused = isStemmePlusProductPaused();
  const canonicalFrequency = resolveCanonicalEmailFrequency({ stored, hasV2 });

  const uiOptIn = stored.notification_email_opt_in;
  let uiEmailEnabled = stored.email_enabled;
  let uiChannelEmail = stored.channel_email;

  if (!isPlus && paused) {
    uiEmailEnabled = uiOptIn && stored.email_enabled;
    uiChannelEmail = uiOptIn && stored.channel_email;
  }

  const ui: NotificationEmailUiState = {
    notification_email_opt_in: uiOptIn,
    email_enabled: uiEmailEnabled,
    channel_email: uiChannelEmail,
    frequency: canonicalFrequency,
    email_frequency_by_channel: v2FrequencyToLegacyChannels(canonicalFrequency),
  };

  let eligibleRealtimeEmail = false;
  let eligibleDigestEmail = false;

  if (isPlus) {
    eligibleDigestEmail = stored.email_enabled && stored.channel_email;
    eligibleRealtimeEmail = eligibleDigestEmail && canonicalFrequency === 'realtime';
  } else if (paused && stored.notification_email_opt_in) {
    eligibleDigestEmail = stored.email_enabled && stored.channel_email;
    eligibleRealtimeEmail = eligibleDigestEmail && canonicalFrequency === 'realtime';
  }

  return {
    stored,
    ui,
    canonicalFrequency,
    eligibleRealtimeEmail,
    eligibleDigestEmail,
  };
}

export function syncPausedFreeEmailStorageFields(args: {
  optIn: boolean;
  update: Record<string, unknown>;
  hasV2: boolean;
}): void {
  args.update[NOTIFICATION_EMAIL_OPT_IN_COLUMN] = args.optIn;
  args.update.email_enabled = args.optIn;
  if (args.hasV2) {
    args.update.channel_email = args.optIn;
  }
}

export type PreferencesPostMergeResult = {
  update: Record<string, unknown>;
  consent: EmailOptInApplyResult;
};

function mayChangeEmailFrequency(args: {
  subscription: UserSubscriptionRow | null | undefined;
  current: Record<string, unknown> | null;
  consent: EmailOptInApplyResult;
}): boolean {
  if (isStemmePlusActive(args.subscription)) return true;
  if (!isStemmePlusProductPaused()) return false;
  return readNotificationEmailOptIn(args.current) || args.consent.requestedOptIn === true;
}

/** Build DB update from POST without writing UI-masked e-post values. */
export function buildPreferencesUpdateFromPost(args: {
  payload: Record<string, unknown>;
  current: Record<string, unknown> | null;
  subscription: UserSubscriptionRow | null | undefined;
  hasV2: boolean;
  fullEntitlements: boolean;
  userId: string;
}): PreferencesPostMergeResult {
  const isPlus = isStemmePlusActive(args.subscription);
  const paused = isStemmePlusProductPaused();
  const update: Record<string, unknown> = { user_id: args.userId };

  const consent = applyNotificationEmailOptInFromPayload({
    payload: args.payload,
    update,
    subscription: args.subscription,
  });

  const frequencyAllowed = mayChangeEmailFrequency({
    subscription: args.subscription,
    current: args.current,
    consent,
  });

  if (consent.consentTouched && !isPlus && paused) {
    syncPausedFreeEmailStorageFields({
      optIn: Boolean(consent.requestedOptIn),
      update,
      hasV2: args.hasV2,
    });
  }

  if (typeof args.payload.email_enabled === 'boolean' && (isPlus || consent.consentTouched)) {
    update.email_enabled = args.payload.email_enabled;
  }

  if (
    typeof args.payload.frequency === 'string' &&
    frequencyAllowed &&
    args.hasV2 &&
  (args.payload.frequency === 'realtime' ||
      args.payload.frequency === 'daily' ||
      args.payload.frequency === 'weekly')
  ) {
    applyUnifiedEmailFrequencyUpdate(
      update,
      args.payload.frequency as NotificationFrequency,
      args.hasV2,
    );
  } else if (
    args.payload.email_frequency_by_channel &&
    typeof args.payload.email_frequency_by_channel === 'object' &&
    frequencyAllowed
  ) {
    const freqs = normalizeEmailFrequencyByChannel(
      args.payload.email_frequency_by_channel as Record<string, unknown>,
    );
    update.email_frequency_by_channel = freqs;
    if (args.hasV2) {
      update.frequency = legacyFrequenciesToV2Frequency(freqs);
    }
  }

  const touchesV2 = V2_KEYS.some((key) => key in args.payload);
  if (touchesV2 && args.hasV2) {
    const v2Payload: Record<string, unknown> = {};
    for (const key of V2_KEYS) {
      if (key in args.payload) {
        v2Payload[key] = args.payload[key];
      }
    }
    if (!isPlus && paused && !consent.consentTouched) {
      delete v2Payload.channel_email;
      delete v2Payload.frequency;
    }
    if (consent.consentTouched && !isPlus && paused) {
      delete v2Payload.channel_email;
      if (!consent.requestedOptIn) {
        delete v2Payload.frequency;
      }
    }
    if (!frequencyAllowed) {
      delete v2Payload.frequency;
    } else if ('frequency' in v2Payload && !('frequency' in update)) {
      applyUnifiedEmailFrequencyUpdate(
        update,
        args.payload.frequency as NotificationFrequency,
        true,
      );
      delete v2Payload.frequency;
    } else if ('frequency' in v2Payload) {
      delete v2Payload.frequency;
    }
    const merged = normalizeNotificationPreferences(
      { ...(args.current ?? {}), ...v2Payload },
      args.fullEntitlements,
    );
    for (const key of V2_KEYS) {
      if (key in v2Payload && key !== 'frequency') {
        update[key] = merged[key as keyof NotificationPreferencesV2];
      }
    }
  }

  return { update, consent };
}