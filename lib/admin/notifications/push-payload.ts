import type {
  AdminNotificationType,
  StoredAdminNotification,
} from '@/lib/admin/notifications/types';

/** Kun generiske titler på låseskjerm — ingen persondata eller sakstittel. */
export const LOCK_SCREEN_PUSH_TITLE_BY_TYPE: Record<AdminNotificationType, string> = {
  approval: 'Godkjenning',
  blog: 'Blogg',
  new_user: 'Ny bruker',
  ops_error: 'Driftsfeil',
  newsletter: 'Nyhetsbrev klar for godkjenning',
};

export type WebPushClientPayload = {
  title: string;
  data: {
    id: string;
    url: string | null;
    type: AdminNotificationType;
  };
};

export function buildWebPushClientPayload(
  notification: StoredAdminNotification,
): WebPushClientPayload {
  return {
    title: LOCK_SCREEN_PUSH_TITLE_BY_TYPE[notification.type],
    data: {
      id: notification.id,
      url: notification.url,
      type: notification.type,
    },
  };
}