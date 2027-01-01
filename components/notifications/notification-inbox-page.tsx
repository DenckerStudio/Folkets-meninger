'use client';

import { useState } from 'react';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { PageHeader } from '@/components/page-header';
import { NotificationInbox } from './notification-inbox';
import { NotificationPreferencesModal } from './notification-preferences-modal';
import { useNotificationsInbox } from './use-notifications-inbox';
import type { InboxTransport } from './inbox-transport';

export function NotificationInboxPage({ userId, transport, onConfigure }: {
  userId: string; transport?: InboxTransport; onConfigure?: () => void;
}) {
  const [prefsOpen, setPrefsOpen] = useState(false);
  const inbox = useNotificationsInbox({ userId, active: true, limit: 200, transport });
  return (
    <DashboardPage className="mx-auto w-full max-w-3xl space-y-5">
      <PageHeader title="Varsler" description="Følg med på oppdateringer, aktivitet og frister på ett sted." />
      <SurfaceCard padded={false} className="overflow-hidden">
        <NotificationInbox inbox={inbox} variant="page" limit={200} onSettings={onConfigure ?? (() => setPrefsOpen(true))} />
      </SurfaceCard>
      {!onConfigure && <NotificationPreferencesModal open={prefsOpen} onClose={() => setPrefsOpen(false)} />}
    </DashboardPage>
  );
}
