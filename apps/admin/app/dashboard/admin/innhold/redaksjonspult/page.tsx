import { Newspaper } from 'lucide-react';
import { RedaksjonspultClient } from '@/components/admin/redaksjonspult-client';
import { requireAdminPage } from '@/lib/admin/gate';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

export const dynamic = 'force-dynamic';

export default async function AdminRedaksjonspultPage() {
  await requireAdminPage(adminHubRoutes.innhold.redaksjonspult);

  return (
    <div className="min-w-0 space-y-6" lang="nb-NO">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-foreground sm:text-2xl">
          <Newspaper className="h-6 w-6 shrink-0 text-brand" aria-hidden />
          Redaksjonspulten
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Samlet kø for redaksjonelle utkast med ukekalender. Ingenting publiseres uten at du
          godkjenner det manuelt.
        </p>
      </div>
      <RedaksjonspultClient />
    </div>
  );
}