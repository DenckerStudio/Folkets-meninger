import {
  ADMIN_NOTIFICATION_TYPES,
  type AdminNotificationType,
} from '@/lib/admin/notifications/types';

/** Manglende rad per bruker/type tolkes som aktivert. */
export function isTypeEnabledForUser(
  disabledByUser: ReadonlyMap<string, Set<AdminNotificationType>>,
  userId: string,
  type: AdminNotificationType,
): boolean {
  const disabled = disabledByUser.get(userId);
  if (!disabled) return true;
  return !disabled.has(type);
}

/**
 * Ekstern leveranse når minst én admin har typen på (explicit eller default).
 * Returnerer false kun når alle kjente admin-brukere har slått av typen.
 */
export function shouldDeliverNotificationType(input: {
  type: AdminNotificationType;
  adminUserIds: readonly string[];
  disabledByUser: ReadonlyMap<string, Set<AdminNotificationType>>;
}): boolean {
  if (input.adminUserIds.length === 0) {
    return true;
  }

  return input.adminUserIds.some((userId) =>
    isTypeEnabledForUser(input.disabledByUser, userId, input.type),
  );
}

export function defaultPreferencesForUi(): { type: AdminNotificationType; enabled: boolean }[] {
  return ADMIN_NOTIFICATION_TYPES.map((type) => ({ type, enabled: true }));
}

export function mergePreferencesForUser(
  rows: { type: AdminNotificationType; enabled: boolean }[],
): { type: AdminNotificationType; enabled: boolean }[] {
  const byType = new Map(rows.map((row) => [row.type, row.enabled]));
  return ADMIN_NOTIFICATION_TYPES.map((type) => ({
    type,
    enabled: byType.get(type) ?? true,
  }));
}

/** Bygger kart med eksplisitt avslåtte typer per bruker. */
export function buildDisabledByUser(
  rows: { user_id: string; type: AdminNotificationType; enabled: boolean }[],
): Map<string, Set<AdminNotificationType>> {
  const map = new Map<string, Set<AdminNotificationType>>();
  for (const row of rows) {
    if (row.enabled) continue;
    let set = map.get(row.user_id);
    if (!set) {
      set = new Set();
      map.set(row.user_id, set);
    }
    set.add(row.type);
  }
  return map;
}