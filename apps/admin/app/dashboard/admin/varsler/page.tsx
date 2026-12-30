import { AdminVarslerClient } from '@/admin-components/admin-notifications/admin-varsler-client';

export const dynamic = 'force-dynamic';

export default function AdminVarslerPage() {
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