import type { NotificationFrequency } from '@/lib/notifications/channels';
import { isStemmePlusProductPaused } from '@/lib/product/flags';
import { isStemmePlusActive, type UserSubscriptionRow } from '@/lib/stemme-plus/tier';

/** Notification UI/options (not AI/BYOK) when Stemme+ is paused for all logged-in users. */
export function hasFullNotificationEntitlements(row: UserSubscriptionRow | null | undefined): boolean {
  return isStemmePlusActive(row) || isStemmePlusProductPaused();
}

/** Free users get a short weekly-style teaser in digest emails. */
export const FREE_DIGEST_MAX_ITEMS = 5;

/** Stemme+ digest includes full bodies and more items. */
export const PLUS_DIGEST_MAX_ITEMS = 50;

export function hasStemmePlusBadge(row: UserSubscriptionRow | null | undefined): boolean {
  return isStemmePlusActive(row);
}

export function canUseAiChatbot(row: UserSubscriptionRow | null | undefined): boolean {
  return isStemmePlusActive(row);
}

export function canManageByok(row: UserSubscriptionRow | null | undefined): boolean {
  return isStemmePlusActive(row);
}

export function canUseRealtimeAlerts(row: UserSubscriptionRow | null | undefined): boolean {
  return hasFullNotificationEntitlements(row);
}

export function canUseDailyDigest(row: UserSubscriptionRow | null | undefined): boolean {
  return hasFullNotificationEntitlements(row);
}

export function digestItemLimit(row: UserSubscriptionRow | null | undefined): number {
  return hasFullNotificationEntitlements(row) ? PLUS_DIGEST_MAX_ITEMS : FREE_DIGEST_MAX_ITEMS;
}

export function digestIncludesBody(row: UserSubscriptionRow | null | undefined): boolean {
  return hasFullNotificationEntitlements(row);
}

export function digestIncludesChannelGroups(row: UserSubscriptionRow | null | undefined): boolean {
  return hasFullNotificationEntitlements(row);
}

export function clampNotificationFrequencyForTier(
  frequency: NotificationFrequency,
  row: UserSubscriptionRow | null | undefined,
): NotificationFrequency {
  if (frequency === 'realtime' && !canUseRealtimeAlerts(row)) {
    return 'daily';
  }
  return frequency;
}

export function normalizeFrequenciesForTier(
  frequencies: Record<string, NotificationFrequency>,
  row: UserSubscriptionRow | null | undefined,
): Record<string, NotificationFrequency> {
  const next: Record<string, NotificationFrequency> = { ...frequencies };
  for (const [channel, frequency] of Object.entries(next)) {
    next[channel] = clampNotificationFrequencyForTier(frequency, row);
  }
  return next;
}
