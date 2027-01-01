'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { mapApiNotification, type InboxItem } from './map-notification';
import { InboxRequestError, makeInboxTransport, type InboxTransport, type MarkReadAction } from './inbox-transport';
import { readInboxArchive, writeInboxArchive } from './inbox-archive';

const INBOX_CHANGED = 'fm-notification-inbox-changed';

const authFailed = (error: unknown) => error instanceof InboxRequestError && error.status === 401;

export function useNotificationsInbox({
  userId, active, limit, transport: providedTransport,
}: { userId: string; active: boolean; limit: number; transport?: InboxTransport }) {
  const transport = useMemo(() => providedTransport ?? makeInboxTransport(), [providedTransport]);
  const [items, setItems] = useState<InboxItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  const busyRef = useRef(false);
  const listSeq = useRef(0);
  const countSeq = useRef(0);
  const listAbort = useRef<AbortController | null>(null);
  const countAbort = useRef<AbortController | null>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      listAbort.current?.abort();
      countAbort.current?.abort();
    };
  }, []);

  const refreshUnread = useCallback(async () => {
    countAbort.current?.abort();
    const abort = new AbortController();
    countAbort.current = abort;
    const seq = ++countSeq.current;
    try {
      const value = await transport.unreadCount(abort.signal);
      if (alive.current && seq === countSeq.current && !abort.signal.aborted) setUnreadCount(value);
    } catch (error) {
      if (alive.current && seq === countSeq.current && !abort.signal.aborted && authFailed(error)) {
        setUnreadCount(null);
        setItems([]);
      }
      // A transient error must not replace a verified count with a fabricated zero.
    }
  }, [transport]);

  const reload = useCallback(async () => {
    if (busyRef.current) return;
    listAbort.current?.abort();
    const abort = new AbortController();
    listAbort.current = abort;
    const seq = ++listSeq.current;
    setLoading(true);
    setLoadError(null);
    try {
      const rows = await transport.list(limit, abort.signal);
      if (!alive.current || seq !== listSeq.current || abort.signal.aborted) return;
      let archived = new Set<string>();
      try { archived = readInboxArchive(window.localStorage, userId, rows.map((n) => n.id)); }
      catch { /* storage may be unavailable, server read state remains usable */ }
      setItems(rows.map((row) => mapApiNotification(row, archived)));
    } catch (error) {
      if (!alive.current || seq !== listSeq.current || abort.signal.aborted) return;
      if (authFailed(error)) { setItems([]); setUnreadCount(null); }
      setLoadError(authFailed(error) ? 'Du må logge inn på nytt for å se varsler.' : 'Kunne ikke hente varsler. Prøv igjen.');
    } finally {
      if (alive.current && seq === listSeq.current && !abort.signal.aborted) setLoading(false);
    }
  }, [limit, transport, userId]);

  useEffect(() => {
    void refreshUnread();
    const timer = window.setInterval(() => void refreshUnread(), 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [refreshUnread]);

  useEffect(() => { if (active) void reload(); }, [active, reload]);

  useEffect(() => {
    const changed = () => {
      if (!busyRef.current) {
        void refreshUnread();
        if (active) void reload();
      }
    };
    window.addEventListener(INBOX_CHANGED, changed);
    return () => window.removeEventListener(INBOX_CHANGED, changed);
  }, [active, refreshUnread, reload]);

  const runAction = useCallback(async (action: () => Promise<void>) => {
    if (busyRef.current) return false;
    busyRef.current = true;
    // Discard list responses that began before this mutation.
    listAbort.current?.abort();
    listSeq.current++;
    countAbort.current?.abort();
    countSeq.current++;
    setLoading(false);
    setBusy(true);
    setActionError(null);
    try {
      await action();
      return true;
    } catch (error) {
      if (alive.current) {
        if (authFailed(error)) { setItems([]); setUnreadCount(null); }
        setActionError(authFailed(error) ? 'Du må logge inn på nytt.' :
          error instanceof Error && error.message.startsWith('Kunne ikke skjule eller vise') ? error.message :
          'Kunne ikke oppdatere varsler. Prøv igjen.');
      }
      return false;
    } finally {
      busyRef.current = false;
      if (alive.current) {
        setBusy(false);
        void refreshUnread();
        window.dispatchEvent(new Event(INBOX_CHANGED));
      }
    }
  }, [refreshUnread]);

  const applyRead = useCallback(async (action: MarkReadAction) => {
    await transport.markRead(action);
    if (!alive.current) return;
    const ids = action.action === 'mark_read' ? new Set(action.ids) : null;
    setItems((list) => list.map((item) => !ids || ids.has(item.id) ? { ...item, unread: false } : item));
  }, [transport]);

  const markRead = useCallback((item: InboxItem) => runAction(async () => {
    if (item.unread) await applyRead({ action: 'mark_read', ids: [item.id] });
  }), [runAction, applyRead]);

  const markAll = useCallback(() => runAction(() => applyRead({ action: 'mark_all_read' })), [runAction, applyRead]);

  const archive = useCallback((item: InboxItem, archived: boolean) => runAction(async () => {
    // Preserve original semantics: archived unread items are marked read via the existing server action.
    if (archived && item.unread) await applyRead({ action: 'mark_read', ids: [item.id] });
    if (!alive.current) return;
    try { writeInboxArchive(window.localStorage, userId, item.id, archived); }
    catch { throw new Error('Kunne ikke skjule eller vise varselet på denne enheten.'); }
    setItems((list) => list.map((row) => row.id === item.id ? { ...row, archived } : row));
  }), [runAction, applyRead, userId]);

  return { items, unreadCount, loading, loadError, actionError, busy, reload, markRead, markAll, archive };
}
