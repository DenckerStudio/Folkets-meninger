'use client';

import { useState } from 'react';
import { NotificationsBellForUser } from '@/components/notifications/notifications-bell';
import { NotificationInboxPage } from '@/components/notifications/notification-inbox-page';
import type { ApiNotification } from '@/components/notifications/map-notification';
import { InboxRequestError, type InboxTransport } from '@/components/notifications/inbox-transport';

function makeFixtureTransport() {
    let failWrite = false;
    let failLoad = false;
    const created = new Date().toISOString();
    let rows: ApiNotification[] = [
      { id: 'fixture-a', title: 'Ny lovsak i et hjertema', body: 'Dette er et syntetisk varsel.', url: '/dashboard/saker', created_at: created, read_at: null, channel: 'categories', type: 'new_case' },
      { id: 'fixture-b', title: 'Høringsfrist nærmer seg', body: 'Et syntetisk høringsvarsel.', url: '/dashboard/horinger', created_at: created, read_at: null, channel: 'general', type: 'hearing_deadline' },
      { id: 'fixture-c', title: 'Tidligere emneoppdatering', body: 'Du har allerede lest dette.', url: null, created_at: created, read_at: created, channel: 'labels', type: 'new_case' },
    ];
    const transport: InboxTransport = {
      async list() {
        if (failLoad) { failLoad = false; throw new InboxRequestError(503); }
        return rows.map((item) => ({ ...item }));
      },
      async unreadCount() { return rows.filter((item) => !item.read_at).length; },
      async markRead(action) {
        if (failWrite) { failWrite = false; throw new InboxRequestError(503); }
        rows = rows.map((item) => action.action === 'mark_all_read' || action.ids.includes(item.id) ? { ...item, read_at: new Date().toISOString() } : item);
      },
    };
    return { transport, failNextWrite: () => { failWrite = true; }, failNextLoad: () => { failLoad = true; } };
}

/** Synthetic, in-memory transport; this fixture never touches notification APIs. */
export function NotificationFixture({ surface }: { surface: 'page' | 'bell' }) {
  const [settings, setSettings] = useState(false);
  const [fixture] = useState(makeFixtureTransport);
  return (
    <main className="mx-auto max-w-4xl space-y-4 px-4 py-8">
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={fixture.failNextWrite}>Feil neste oppdatering</button>
        <button type="button" onClick={fixture.failNextLoad}>Feil neste lasting</button>
        {settings && <p role="status">Syntetiske innstillinger</p>}
      </div>
      {surface === 'bell' ? (
        <div data-testid="notification-fixture-bell" className="flex justify-end">
          <NotificationsBellForUser userId="notification-fixture" transport={fixture.transport} onConfigure={() => setSettings(true)} />
        </div>
      ) : (
        <NotificationInboxPage userId="notification-fixture" transport={fixture.transport} onConfigure={() => setSettings(true)} />
      )}
      <p>Bakgrunnsinnhold for tastaturtest.</p>
    </main>
  );
}
