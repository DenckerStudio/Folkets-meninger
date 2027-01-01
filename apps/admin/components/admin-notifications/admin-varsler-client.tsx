'use client';

import { useCallback, useEffect, useState } from 'react';
import { BellRing, Settings2 } from 'lucide-react';
import { ADMIN_NOTIFICATION_TYPES, type AdminNotificationType, type AdminNotificationPreferenceRow } from '@/lib/admin/notifications/types';
import { ADMIN_NOTIFICATION_TYPE_LABELS_NB } from '@/lib/admin/notifications/labels';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  fetchVapidPublicKey, isIosDevice, isStandaloneDisplayMode,
  persistPushSubscription, subscribeBrowserPush, unsubscribeBrowserPush,
} from '@/admin-components/admin-notifications/push-subscribe';
import { AdminInbox } from './admin-inbox';
import { ADMIN_INBOX_FIXTURE_API, adminNotificationJson, useAdminInbox } from './use-admin-inbox';

const PREFS = '/api/admin/notifications/preferences';

export function AdminVarslerClient({ fixture = false }: { fixture?: boolean } = {}) {
  const inbox = useAdminInbox(true, 50, fixture);
  const prefsPath = fixture ? ADMIN_INBOX_FIXTURE_API + '/preferences' : PREFS;
  const [preferences, setPreferences] = useState<AdminNotificationPreferenceRow[] | null>(null);
  const [preferencesError, setPreferencesError] = useState(false);
  const [preferencesBusy, setPreferencesBusy] = useState(false);
  const [preferencesSaved, setPreferencesSaved] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);
  const [iosHint, setIosHint] = useState(false);

  const loadPreferences = useCallback(async () => {
    setPreferencesBusy(true);
    setPreferencesError(false);
    try {
      const result = await adminNotificationJson<{ preferences: AdminNotificationPreferenceRow[] }>(prefsPath);
      if (!Array.isArray(result.preferences) || !ADMIN_NOTIFICATION_TYPES.every((type) => result.preferences.some((row) => row.type === type && typeof row.enabled === 'boolean'))) throw new Error('Ugyldige preferanser');
      setPreferences(result.preferences);
    } catch {
      setPreferencesError(true);
    } finally {
      setPreferencesBusy(false);
    }
  }, [prefsPath]);

  useEffect(() => {
    void loadPreferences();
    setIosHint(isIosDevice() && !isStandaloneDisplayMode());
    if (!fixture && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.ready.then(async (reg) => {
        setPushEnabled(Boolean(await reg.pushManager.getSubscription()));
      }).catch(() => setPushError('Kunne ikke kontrollere push-status på denne enheten.'));
    }
  }, [loadPreferences, fixture]);

  const togglePreference = async (type: AdminNotificationType, enabled: boolean) => {
    if (!preferences || preferencesBusy) return;
    setPreferencesBusy(true);
    setPreferencesError(false);
    setPreferencesSaved(false);
    try {
      // The API accepts a single preference; avoid overwriting other devices' changes.
      const result = await adminNotificationJson<{ preferences: AdminNotificationPreferenceRow[] }>(prefsPath, {
        method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ preferences: [{ type, enabled }] }),
      });
      if (!Array.isArray(result.preferences) || !ADMIN_NOTIFICATION_TYPES.every((t) => result.preferences.some((row) => row.type === t && typeof row.enabled === 'boolean'))) throw new Error('Ugyldige preferanser');
      setPreferences(result.preferences);
      setPreferencesSaved(true);
    } catch {
      setPreferencesError(true);
    } finally {
      setPreferencesBusy(false);
    }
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
    <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)] lg:items-start">
      <AdminInbox inbox={inbox} />
      <aside aria-label="Varselinnstillinger" className="min-w-0 space-y-4">
        <section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted"><BellRing className="size-5" aria-hidden /></span>
            <div><h2 className="font-semibold">Push-varsler</h2><p className="text-sm text-muted-foreground">Denne enheten. Sensitive detaljer vises bare inne i appen.</p></div>
          </div>
          {iosHint && <p className="text-sm text-muted-foreground">På iOS: installer FM Admin på Hjem-skjermen før du aktiverer varsler.</p>}
          <Button type="button" variant={pushEnabled ? 'outline' : 'default'} className="min-h-11 w-full" disabled={pushBusy || fixture} onClick={() => void (pushEnabled ? disablePush() : enablePush())}>
            {pushEnabled ? 'Slå av push-varsler' : 'Aktiver varsler'}
          </Button>
          {pushError && <p role="alert" className="break-words text-sm text-destructive">{pushError}</p>}
        </section>
        <section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted"><Settings2 className="size-5" aria-hidden /></span>
            <div><h2 className="font-semibold">Varseltyper</h2><p className="text-sm text-muted-foreground">Gjelder din administratorkonto på tvers av enheter.</p></div>
          </div>
          {!preferences && !preferencesError && <p role="status" className="text-sm text-muted-foreground">Laster innstillinger…</p>}
          {preferencesError && <div role="alert" className="space-y-2 text-sm text-destructive"><p>Kunne ikke bekrefte innstillingene.</p><Button variant="outline" className="min-h-11" disabled={preferencesBusy} onClick={() => void loadPreferences()}>Prøv igjen</Button></div>}
          {preferences && <ul className="divide-y divide-border">
            {ADMIN_NOTIFICATION_TYPES.map((type) => {
              const enabled = preferences.find((row) => row.type === type)?.enabled;
              return <li key={type} className="flex min-h-12 min-w-0 items-center justify-between gap-3">
                <label htmlFor={'pref-' + type} className="flex min-h-11 flex-1 cursor-pointer items-center text-sm">{ADMIN_NOTIFICATION_TYPE_LABELS_NB[type]}</label>
                <Checkbox aria-label={ADMIN_NOTIFICATION_TYPE_LABELS_NB[type]} className="size-11" id={'pref-' + type} checked={enabled === true} disabled={preferencesBusy || preferencesError} onCheckedChange={(checked) => void togglePreference(type, checked === true)} />
              </li>;
            })}
          </ul>}
          {preferencesSaved && !preferencesError && <p role="status" className="text-sm text-muted-foreground">Innstillinger lagret.</p>}
        </section>
      </aside>
    </div>
  );
}
