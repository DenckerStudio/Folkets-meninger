'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  emitAdminNotificationUnreadDelta,
  requestMarkAdminNotificationRead,
} from '@/lib/admin/notifications/mark-read-client';
import {
  FM_ADMIN_NAVIGATE_MESSAGE_TYPE,
  isSafeAdminNotificationRelativeUrl,
} from '@/lib/admin/notifications/sw-client';

export function AdminPwaRegister() {
  const router = useRouter();

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    const register = async () => {
      try {
        await navigator.serviceWorker.register('/sw.js', {
          scope: '/',
          updateViaCache: 'none',
        });
      } catch (err) {
        console.warn('[fm-admin] service worker registration failed', err);
      }
    };

    const onServiceWorkerMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      if (data.type !== FM_ADMIN_NAVIGATE_MESSAGE_TYPE) return;

      const path = typeof data.url === 'string' ? data.url.trim() : '';
      if (!path || !isSafeAdminNotificationRelativeUrl(path, window.location.origin)) return;

      router.push(path);

      const notificationId =
        typeof data.notificationId === 'string' ? data.notificationId.trim() : '';
      if (!notificationId) return;

      void requestMarkAdminNotificationRead(notificationId).then((ok) => {
        // Refresh the shared inbox count only after the server confirms the read.
        if (ok) emitAdminNotificationUnreadDelta(-1);
      });
    };

    void register();
    navigator.serviceWorker.addEventListener('message', onServiceWorkerMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', onServiceWorkerMessage);
    };
  }, [router]);

  return null;
}