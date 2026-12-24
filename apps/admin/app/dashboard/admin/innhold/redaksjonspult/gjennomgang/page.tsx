import { Suspense } from 'react';
import { RedaksjonspultGjennomgangClient } from '@/components/admin/redaksjonspult-gjennomgang-client';
import { requireAdminPage } from '@/lib/admin/gate';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

export const dynamic = 'force-dynamic';

export default async function AdminRedaksjonspultGjennomgangPage() {
  await requireAdminPage(`${adminHubRoutes.innhold.redaksjonspult}/gjennomgang`);

  return (
    <div className="min-w-0 space-y-6" lang="nb-NO">
      <Suspense
        fallback={
          <p className="text-sm text-muted-foreground" aria-live="polite">
            Laster gjennomgang…
          </p>
        }
      >
        <RedaksjonspultGjennomgangClient />
      </Suspense>
    </div>
  );
}