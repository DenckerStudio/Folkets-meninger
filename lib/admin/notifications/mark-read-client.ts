import { adminHubRoutes } from '@/lib/admin/hub-routes';

export const ADMIN_NOTIFICATION_MARK_READ_URL = '/api/admin/notifications';

export const FM_ADMIN_UNREAD_DELTA_EVENT = 'fm-admin:notifications-unread-delta';

export function emitAdminNotificationUnreadDelta(delta: number): void {
  if (typeof window === 'undefined' || delta === 0) return;
  window.dispatchEvent(
    new CustomEvent(FM_ADMIN_UNREAD_DELTA_EVENT, { detail: { delta } }),
  );
}

export async function requestMarkAdminNotificationRead(
  id: string,
  options?: { keepalive?: boolean },
): Promise<boolean> {
  try {
    const res = await fetch(ADMIN_NOTIFICATION_MARK_READ_URL, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id }),
      keepalive: options?.keepalive ?? false,
    });
    return res.ok;
  } catch {
    return false;
  }
}

export type MarkAdminNotificationReadOptimisticOptions = {
  id: string;
  wasUnread: boolean;
  onMarkLocal: () => void;
  onRevertLocal?: () => void;
  onBadgeDelta?: (delta: number) => void;
};

/** Optimistisk markering + PATCH med keepalive (overlever navigasjon). */
export async function markAdminNotificationReadOptimistic(
  options: MarkAdminNotificationReadOptimisticOptions,
): Promise<void> {
  if (!options.wasUnread) return;

  options.onMarkLocal();
  options.onBadgeDelta?.(-1);
  emitAdminNotificationUnreadDelta(-1);

  const ok = await requestMarkAdminNotificationRead(options.id, { keepalive: true });
  if (!ok) {
    options.onRevertLocal?.();
    options.onBadgeDelta?.(1);
    emitAdminNotificationUnreadDelta(1);
  }
}

export function varslerFallbackPathForNotificationId(id: string | null | undefined): string {
  const trimmed = typeof id === 'string' ? id.trim() : '';
  if (!trimmed) return adminHubRoutes.varsler;
  const params = new URLSearchParams({ id: trimmed });
  return `${adminHubRoutes.varsler}?${params.toString()}`;
}