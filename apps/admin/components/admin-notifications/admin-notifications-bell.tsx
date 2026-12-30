'use client';

import Link from 'next/link';
import { Bell } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FM_ADMIN_UNREAD_DELTA_EVENT } from '@/lib/admin/notifications/mark-read-client';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { cn } from '@/lib/utils';

const POLL_MS = 60_000;

async function fetchUnreadCount(): Promise<number> {
  const res = await fetch('/api/admin/notifications/unread-count', { credentials: 'include' });
  if (!res.ok) return 0;
  const data = (await res.json()) as { count?: number };
  return typeof data.count === 'number' ? data.count : 0;
}

function applyAppBadge(count: number): void {
  if (typeof navigator === 'undefined') return;
  const badge = navigator as Navigator & {
    setAppBadge?: (count: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  if (count > 0 && badge.setAppBadge) {
    void badge.setAppBadge(count);
  } else if (badge.clearAppBadge) {
    void badge.clearAppBadge();
  }
}

export function AdminNotificationsBell() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const tick = async () => {
      try {
        const next = await fetchUnreadCount();
        if (cancelled) return;
        setCount(next);
        applyAppBadge(next);
      } catch {
        // ignorer
      }
    };

    void tick();
    const interval = window.setInterval(() => void tick(), POLL_MS);
    const onFocus = () => void tick();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);

    const onUnreadDelta = (event: Event) => {
      const detail = (event as CustomEvent<{ delta?: number }>).detail;
      const delta = typeof detail?.delta === 'number' ? detail.delta : 0;
      if (delta === 0) return;
      setCount((prev) => {
        const next = Math.max(0, prev + delta);
        applyAppBadge(next);
        return next;
      });
    };
    window.addEventListener(FM_ADMIN_UNREAD_DELTA_EVENT, onUnreadDelta);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
      window.removeEventListener(FM_ADMIN_UNREAD_DELTA_EVENT, onUnreadDelta);
    };
  }, []);

  const label =
    count > 0 ? `Varsler, ${count} ulest${count === 1 ? '' : 'e'}` : 'Varsler';

  return (
    <Link
      href={adminHubRoutes.varsler}
      aria-label={label}
      className={cn(
        'relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
      )}
    >
      <Bell className="size-5" aria-hidden />
      {count > 0 ? (
        <span
          className={cn(
            'absolute right-1 top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-semibold leading-none text-brand-foreground',
          )}
        >
          {count > 99 ? '99+' : count}
        </span>
      ) : null}
    </Link>
  );
}