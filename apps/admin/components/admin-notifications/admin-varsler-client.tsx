'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ADMIN_NOTIFICATION_TYPES, type AdminNotificationType } from '@/lib/admin/notifications/types';
import { ADMIN_NOTIFICATION_TYPE_LABELS_NB } from '@/lib/admin/notifications/labels';
import {
  isSafeAdminNotificationRelativeUrl,
  resolveAdminNotificationUrlOrigin,
} from '@/lib/admin/notifications/sw-client';

function notificationLinkOrigin(): string {
  if (typeof window !== 'undefined') return window.location.origin;
  return resolveAdminNotificationUrlOrigin();
}
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import {
  fetchVapidPublicKey,
  isIosDevice,
  isStandaloneDisplayMode,
  persistPushSubscription,
  subscribeBrowserPush,
  unsubscribeBrowserPush,
} from '@/admin-components/admin-notifications/push-subscribe';

type NotificationRow = {
  id: string;
  type: AdminNotificationType;
  severity: string;
  title: string;
  body: string;
  url: string | null;
  read_at: string | null;
  created_at: string;
};

type PreferenceRow = {
  type: AdminNotificationType;
  enabled: boolean;
};

export function AdminVarslerClient() {
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [preferences, setPreferences] = useState<PreferenceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);
  const [iosHint] = useState(() => isIosDevice() && !isStandaloneDisplayMode());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [listRes, prefRes] = await Promise.all([
        fetch('/api/admin/notifications?limit=50', { credentials: 'include' }),
        fetch('/api/admin/notifications/preferences', { credentials: 'include' }),
      ]);
      if (listRes.ok) {
        const data = (await listRes.json()) as { items?: NotificationRow[] };
        setItems(data.items ?? []);
      }
      if (prefRes.ok) {
        const data = (await prefRes.json()) as { preferences?: PreferenceRow[] };
        setPreferences(data.preferences ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.ready.then(async (reg) => {
        const sub = await reg.pushManager.getSubscription();
        setPushEnabled(Boolean(sub));
      });
    }
  }, [load]);

  const markRead = async (id: string) => {
    await fetch('/api/admin/notifications', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    await load();
  };

  const markAllRead = async () => {
    await fetch('/api/admin/notifications/mark-all-read', {
      method: 'POST',
      credentials: 'include',
    });
    await load();
  };

  const savePreferences = async (next: PreferenceRow[]) => {
    setPreferences(next);
    await fetch('/api/admin/notifications/preferences', {
      method: 'PUT',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ preferences: next }),
    });
  };

  const togglePreference = (type: AdminNotificationType, enabled: boolean) => {
    const next = ADMIN_NOTIFICATION_TYPES.map((t) => {
      const existing = preferences.find((row) => row.type === t);
      if (t === type) return { type, enabled };
      return { type: t, enabled: existing?.enabled ?? true };
    });
    void savePreferences(next);
  };

  const enablePush = async () => {
    setPushError(null);
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      setPushError('Push-varsler støttes ikke i denne nettleseren.');
      return;
    }
    if (isIosDevice() && !isStandaloneDisplayMode()) {
      setPushError(
        'På iPhone/iPad må du legge FM Admin på Hjem-skjermen (iOS 16.4+) før du kan aktivere varsler.',
      );
      return;
    }

    setPushBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setPushError('Du må tillate varsler i nettleseren.');
        return;
      }
      const publicKey = await fetchVapidPublicKey();
      const subscription = await subscribeBrowserPush(publicKey);
      await persistPushSubscription(subscription);
      setPushEnabled(true);
    } catch (err) {
      setPushError(err instanceof Error ? err.message : 'Kunne ikke aktivere push-varsler.');
    } finally {
      setPushBusy(false);
    }
  };

  const disablePush = async () => {
    setPushBusy(true);
    setPushError(null);
    try {
      await unsubscribeBrowserPush();
      setPushEnabled(false);
    } catch (err) {
      setPushError(err instanceof Error ? err.message : 'Kunne ikke slå av push-varsler.');
    } finally {
      setPushBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-6">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Push-varsler</h2>
          <p className="text-sm text-muted-foreground">
            Aktiver push på denne enheten. Sensitive detaljer vises bare inne i appen.
          </p>
        </div>
        {iosHint ? (
          <p className="text-sm text-muted-foreground">
            Tips for iOS: installer FM Admin på Hjem-skjermen, åpne appen derfra, og trykk deretter
            «Aktiver varsler».
          </p>
        ) : null}
        <Button
          type="button"
          className="min-h-11"
          disabled={pushBusy}
          onClick={() => void (pushEnabled ? disablePush() : enablePush())}
        >
          {pushEnabled ? 'Slå av push-varsler' : 'Aktiver varsler'}
        </Button>
        {pushError ? <p className="text-sm text-destructive">{pushError}</p> : null}
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-6">
        <h2 className="text-lg font-semibold text-foreground">Typer</h2>
        <p className="text-sm text-muted-foreground">
          Velg hvilke varsler du vil motta (gjelder din bruker på tvers av enheter).
        </p>
        <ul className="space-y-3">
          {ADMIN_NOTIFICATION_TYPES.map((type) => {
            const pref = preferences.find((row) => row.type === type);
            const enabled = pref?.enabled ?? true;
            return (
              <li key={type} className="flex items-center justify-between gap-4">
                <label htmlFor={`pref-${type}`} className="text-foreground">
                  {ADMIN_NOTIFICATION_TYPE_LABELS_NB[type]}
                </label>
                <Checkbox
                  id={`pref-${type}`}
                  checked={enabled}
                  onCheckedChange={(checked) => togglePreference(type, checked === true)}
                />
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-foreground">Innboks</h2>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => void markAllRead()}>
            Marker alle som lest
          </Button>
        </div>
        {loading ? (
          <p className="text-muted-foreground">Laster…</p>
        ) : items.length === 0 ? (
          <p className="text-muted-foreground">Ingen varsler ennå.</p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {items.map((item) => (
              <li
                key={item.id}
                className={cn(
                  'space-y-1 px-4 py-3',
                  item.read_at ? 'opacity-70' : 'bg-muted/30',
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      {ADMIN_NOTIFICATION_TYPE_LABELS_NB[item.type]}
                    </p>
                    <p className="font-medium text-foreground">{item.title}</p>
                    <p className="text-sm text-muted-foreground">{item.body}</p>
                    {item.url &&
                    isSafeAdminNotificationRelativeUrl(item.url, notificationLinkOrigin()) ? (
                      <Link
                        href={item.url}
                        className="text-sm font-medium text-brand underline-offset-4 hover:underline"
                      >
                        Åpne
                      </Link>
                    ) : null}
                  </div>
                  {!item.read_at ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="min-h-11 shrink-0"
                      onClick={() => void markRead(item.id)}
                    >
                      Marker lest
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}