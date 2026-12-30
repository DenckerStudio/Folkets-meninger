import type { NotificationDelivery } from '@/lib/admin/notifications/delivery';
import { resolveNotificationDelivery } from '@/lib/admin/notifications/delivery';
import { shouldDeliverNotificationType } from '@/lib/admin/notifications/preferences';
import {
  insertAdminNotification,
  loadDeliveryPreferenceContext,
} from '@/lib/admin/notifications/repository';
import type {
  AdminNotificationType,
  NotifyAdminInput,
  StoredAdminNotification,
} from '@/lib/admin/notifications/types';
import { notifyAdminInputSchema } from '@/lib/admin/notifications/types';

export type NotifyAdminDeps = {
  insert: (input: NotifyAdminInput) => Promise<StoredAdminNotification>;
  loadPreferences: () => Promise<{
    adminUserIds: string[];
    disabledByUser: Map<string, Set<AdminNotificationType>>;
  }>;
  delivery: NotificationDelivery;
};

function defaultDeps(): NotifyAdminDeps {
  return {
    insert: insertAdminNotification,
    loadPreferences: loadDeliveryPreferenceContext,
    delivery: resolveNotificationDelivery(),
  };
}

/**
 * Lagrer varsel og forsøker ekstern leveranse. Kaster aldri pga. leveransefeil.
 */
export async function notifyAdmin(
  raw: NotifyAdminInput,
  deps: NotifyAdminDeps = defaultDeps(),
): Promise<StoredAdminNotification> {
  const input = notifyAdminInputSchema.parse(raw);
  const stored = await deps.insert(input);

  try {
    const { adminUserIds, disabledByUser } = await deps.loadPreferences();
    const deliver = shouldDeliverNotificationType({
      type: input.type,
      adminUserIds,
      disabledByUser,
    });

    if (deliver) {
      await deps.delivery.deliver(stored);
    }
  } catch (err) {
    console.error(
      '[fm-admin] admin_notification_delivery_failed',
      err instanceof Error ? err.message : err,
    );
  }

  return stored;
}