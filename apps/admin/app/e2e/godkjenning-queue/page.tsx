import { Suspense } from 'react';
import AdminGodkjenningClient from '../../dashboard/admin/godkjenning/admin-godkjenning-client';
import { godkjenningQueueE2eClientApiPaths } from '@/lib/admin/godkjenning/api-paths';
import { isGodkjenningQueueE2eMode } from '@/lib/admin/godkjenning/e2e-mode';

export const dynamic = 'force-dynamic';

export default function GodkjenningQueueE2ePage() {
  if (!isGodkjenningQueueE2eMode()) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Denne siden er kun tilgjengelig når FM_GODKJENNING_QUEUE_E2E=1.
      </p>
    );
  }

  return (
    <div className="min-w-0 p-4" lang="nb-NO">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Laster utkastkø…</p>}>
        <AdminGodkjenningClient apiPaths={godkjenningQueueE2eClientApiPaths} />
      </Suspense>
    </div>
  );
}