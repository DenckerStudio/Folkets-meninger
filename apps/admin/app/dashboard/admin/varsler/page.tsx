import { AdminVarslerClient } from '@/admin-components/admin-notifications/admin-varsler-client';
import { requireAdminPage } from '@/lib/admin/gate';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

export const dynamic = 'force-dynamic';

export default async function AdminVarslerPage() {
  await requireAdminPage(adminHubRoutes.varsler);
  return (
    <div className="space-y-2">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Varsler</h1>
        <p className="text-muted-foreground">
          Innboks, push-innstillinger og typer du vil motta.
        </p>
      </div>
      <AdminVarslerClient />
    </div>
  );
}