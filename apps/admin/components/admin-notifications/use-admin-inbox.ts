'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { StoredAdminNotification } from '@/lib/admin/notifications/types';
import { FM_ADMIN_UNREAD_DELTA_EVENT } from '@/lib/admin/notifications/mark-read-client';

const API = '/api/admin/notifications';
export const ADMIN_INBOX_FIXTURE_API = '/api/e2e/admin-notifications';
const CHANGED = 'fm-admin:notifications-changed';

export async function adminNotificationJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, { credentials: 'include', cache: 'no-store', ...init });
  if (!response.ok) throw new Error('Forespørselen mislyktes');
  return response.json() as Promise<T>;
}

export function useAdminInbox(active: boolean, limit: number, fixture = false) {
  const api = fixture ? ADMIN_INBOX_FIXTURE_API : API;
  const [items, setItems] = useState<StoredAdminNotification[]>([]);
  const [count, setCount] = useState<number | null>(null);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState(false);
  const [countError, setCountError] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [busy, setBusy] = useState(false);
  const listVersion = useRef(0);
  const countVersion = useRef(0);
  const mutation = useRef(false);

  const refreshCount = useCallback(async () => {
    const version = ++countVersion.current;
    try {
      const data = await adminNotificationJson<{ count: number }>(api + '/unread-count');
      if (!Number.isSafeInteger(data.count) || data.count < 0) throw new Error('Ugyldig antall');
      if (version !== countVersion.current) return;
      setCount(data.count);
      setCountError(false);
    } catch {
      if (version === countVersion.current) setCountError(true);
    }
  }, [api]);

  const refreshList = useCallback(async () => {
    const version = ++listVersion.current;
    setLoading(true);
    setListError(false);
    try {
      const data = await adminNotificationJson<{ items: StoredAdminNotification[] }>(
        api + '?limit=' + limit + '&unreadOnly=' + (unreadOnly ? '1' : '0'),
      );
      if (!Array.isArray(data.items)) throw new Error('Ugyldig innboks');
      if (version === listVersion.current) setItems(data.items);
    } catch {
      if (version === listVersion.current) setListError(true);
    } finally {
      if (version === listVersion.current) setLoading(false);
    }
  }, [api, limit, unreadOnly]);

  const refresh = useCallback(() => {
    void refreshCount();
    if (active) void refreshList();
  }, [active, refreshCount, refreshList]);

  const invalidate = useCallback(() => {
    ++listVersion.current;
    ++countVersion.current;
  }, []);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    window.addEventListener(CHANGED, refresh);
    window.addEventListener(FM_ADMIN_UNREAD_DELTA_EVENT, refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      invalidate();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener(CHANGED, refresh);
      window.removeEventListener(FM_ADMIN_UNREAD_DELTA_EVENT, refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [refresh, invalidate]);

  const mutate = async (id?: string) => {
    if (mutation.current) return false;
    mutation.current = true;
    setBusy(true);
    setActionError(false);
    try {
      if (id) {
        const result = await adminNotificationJson<{ ok: boolean }>(api, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }), keepalive: true });
        if (result.ok !== true) throw new Error('Kunne ikke markere');
      } else {
        const result = await adminNotificationJson<{ updated: number }>(api + '/mark-all-read', { method: 'POST' });
        if (!Number.isSafeInteger(result.updated) || result.updated < 0) throw new Error('Kunne ikke markere');
      }
      // Read status is shared by the admin team. Fetch confirmed state instead of subtracting a local list count.
      window.dispatchEvent(new Event(CHANGED));
      return true;
    } catch {
      setActionError(true);
      return false;
    } finally {
      setBusy(false);
      mutation.current = false;
    }
  };

  return { items, count, unreadOnly, setUnreadOnly, loading, listError, countError, actionError, busy, refresh, mutate };
}

export type AdminInbox = ReturnType<typeof useAdminInbox>;
