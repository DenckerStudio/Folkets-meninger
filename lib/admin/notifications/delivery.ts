import type { StoredAdminNotification } from '@/lib/admin/notifications/types';
import { getWebPushVapidConfig } from '@/lib/admin/notifications/vapid';
import { WebPushNotificationDelivery } from '@/lib/admin/notifications/web-push-delivery';

/** Pluggable utgående kanal (ntfy, Gotify, Novu, web-push, …). */
export type NotificationDelivery = {
  deliver(notification: StoredAdminNotification): Promise<void>;
};

export class NoOpNotificationDelivery implements NotificationDelivery {
  async deliver(_notification: StoredAdminNotification): Promise<void> {
    // Ingen ekstern kanal — kun lagring i DB.
  }
}

export class LogNotificationDelivery implements NotificationDelivery {
  async deliver(notification: StoredAdminNotification): Promise<void> {
    console.info(
      '[fm-admin] admin_notification_delivery',
      JSON.stringify({
        id: notification.id,
        type: notification.type,
        severity: notification.severity,
      }),
    );
  }
}

let loggedMissingVapid = false;

const providers: Record<string, () => NotificationDelivery> = {
  noop: () => new NoOpNotificationDelivery(),
  log: () => new LogNotificationDelivery(),
  webpush: () => new WebPushNotificationDelivery(),
};

export function resolveNotificationDelivery(): NotificationDelivery {
  const override = process.env.ADMIN_NOTIFICATION_DELIVERY?.trim().toLowerCase();

  if (override === 'noop') {
    return new NoOpNotificationDelivery();
  }
  if (override === 'log') {
    return new LogNotificationDelivery();
  }
  if (override === 'webpush' || !override) {
    if (!getWebPushVapidConfig()) {
      if (!loggedMissingVapid) {
        loggedMissingVapid = true;
        console.warn(
          '[fm-admin] WEB_PUSH_VAPID_* mangler — web push deaktivert (noop). Sett nøkler for ekstern leveranse.',
        );
      }
      return new NoOpNotificationDelivery();
    }
    return new WebPushNotificationDelivery();
  }

  const factory = providers[override];
  if (factory) {
    return factory();
  }

  return new LogNotificationDelivery();
}