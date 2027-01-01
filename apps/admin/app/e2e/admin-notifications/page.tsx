import { notFound } from 'next/navigation';
import { AdminAppShell } from '@/admin-components/admin-app-shell';
import { AdminNotificationsBell } from '@/admin-components/admin-notifications/admin-notifications-bell';
import { AdminVarslerClient } from '@/admin-components/admin-notifications/admin-varsler-client';

export const dynamic = 'force-dynamic';

export default function AdminNotificationsE2ePage() {
  if (process.env.FM_ADMIN_NOTIFICATIONS_E2E !== '1') notFound();
  // Synthetic client uses an unimplemented E2E-only API namespace intercepted by Playwright.
  // Even outside Playwright this fixture cannot access the real notification APIs.
  return <AdminAppShell trailing={<AdminNotificationsBell fixture />}><h1 className="text-2xl font-semibold">Varsler</h1><AdminVarslerClient fixture /></AdminAppShell>;
}
