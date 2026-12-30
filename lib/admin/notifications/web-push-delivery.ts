import webpush from 'web-push';
import type { NotificationDelivery } from '@/lib/admin/notifications/delivery';
import { isTypeEnabledForUser } from '@/lib/admin/notifications/preferences';
import { buildWebPushClientPayload } from '@/lib/admin/notifications/push-payload';
import {
  deletePushSubscriptionByEndpoint,
  listPushSubscriptions,
  loadDeliveryPreferenceContext,
  touchPushSubscriptionLastUsed,
  type AdminPushSubscriptionRow,
} from '@/lib/admin/notifications/repository';
import type {
  AdminNotificationType,
  StoredAdminNotification,
} from '@/lib/admin/notifications/types';
import { getWebPushVapidConfig } from '@/lib/admin/notifications/vapid';

export type WebPushSendError = {
  statusCode?: number;
};

export type WebPushDeliveryDeps = {
  listSubscriptions: () => Promise<AdminPushSubscriptionRow[]>;
  loadPreferences: () => Promise<{
    disabledByUser: Map<string, Set<AdminNotificationType>>;
  }>;
  sendNotification: (
    row: AdminPushSubscriptionRow,
    payload: string,
  ) => Promise<void>;
  removeSubscription: (endpoint: string) => Promise<void>;
  touchSubscription: (endpoint: string) => Promise<void>;
};

export function isPushSubscriptionGone(statusCode: number | undefined): boolean {
  return statusCode === 404 || statusCode === 410;
}

async function defaultSendNotification(row: AdminPushSubscriptionRow, payload: string): Promise<void> {
  const vapid = getWebPushVapidConfig();
  if (!vapid) {
    return Promise.resolve();
  }

  webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

  await webpush.sendNotification(
    {
      endpoint: row.endpoint,
      keys: {
        p256dh: row.p256dh,
        auth: row.auth_key,
      },
    },
    payload,
  );
}

function defaultDeps(): WebPushDeliveryDeps {
  return {
    listSubscriptions: listPushSubscriptions,
    loadPreferences: async () => {
      const ctx = await loadDeliveryPreferenceContext();
      return { disabledByUser: ctx.disabledByUser };
    },
    sendNotification: defaultSendNotification,
    removeSubscription: deletePushSubscriptionByEndpoint,
    touchSubscription: touchPushSubscriptionLastUsed,
  };
}

export async function deliverWebPushToSubscriptions(
  notification: StoredAdminNotification,
  deps: WebPushDeliveryDeps = defaultDeps(),
): Promise<void> {
  const [subscriptions, { disabledByUser }] = await Promise.all([
    deps.listSubscriptions(),
    deps.loadPreferences(),
  ]);

  const payload = JSON.stringify(buildWebPushClientPayload(notification));

  for (const row of subscriptions) {
    if (!isTypeEnabledForUser(disabledByUser, row.user_id, notification.type)) {
      continue;
    }

    try {
      await deps.sendNotification(row, payload);
      await deps.touchSubscription(row.endpoint);
    } catch (err) {
      const statusCode = (err as WebPushSendError).statusCode;
      if (isPushSubscriptionGone(statusCode)) {
        try {
          await deps.removeSubscription(row.endpoint);
        } catch (removeErr) {
          console.error(
            '[fm-admin] push_subscription_remove_failed',
            removeErr instanceof Error ? removeErr.message : removeErr,
          );
        }
      } else {
        console.error(
          '[fm-admin] push_delivery_failed',
          err instanceof Error ? err.message : err,
        );
      }
    }
  }
}

export class WebPushNotificationDelivery implements NotificationDelivery {
  constructor(private readonly deps: WebPushDeliveryDeps = defaultDeps()) {}

  async deliver(notification: StoredAdminNotification): Promise<void> {
    await deliverWebPushToSubscriptions(notification, this.deps);
  }
}