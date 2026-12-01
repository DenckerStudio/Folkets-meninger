import { Suspense } from 'react';
import { requireAdminPage } from '@/lib/admin/gate';
import { isAdminLocalAiHubEnabled } from '@/lib/admin/local-ai-hub/flags';
import { loadLocalAiOverviewCached } from '@/lib/admin/local-ai-hub/overview-cache';
import { routes } from '@/lib/routes';
import AdminLocalAiHubClient, { LocalAiHubPageSkeleton } from './admin-local-ai-hub-client';
import { AdminBackLink } from '@/components/admin/admin-shell';

export default async function AdminOppgaverPage() {
  await requireAdminPage(routes.adminOppgaver);

  if (!isAdminLocalAiHubEnabled()) {
    return (
      <div className="space-y-6">
        <AdminBackLink />
        <header>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">Lokal-AI</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Lokal-AI-oversikten er ikke aktivert i dette miljøet (mangler FEATURE_ADMIN_LOCAL_AI_HUB).
          </p>
        </header>
      </div>
    );
  }

  const { result: initial } = await loadLocalAiOverviewCached();
  return (
    <Suspense fallback={<LocalAiHubPageSkeleton />}>
      <AdminLocalAiHubClient initial={initial} />
    </Suspense>
  );
}