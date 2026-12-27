import { Suspense } from 'react';
import AdminGodkjenningClient from './admin-godkjenning-client';
import { requireAdminPage } from '@/lib/admin/gate';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

export default async function AdminGodkjenningPage() {
  await requireAdminPage(adminHubRoutes.godkjenning);
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Laster utkastkø…</p>}>
      <AdminGodkjenningClient />
    </Suspense>
  );
}