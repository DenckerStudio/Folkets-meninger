'use client';

import { AdminDriftClient } from '../app/dashboard/admin/drift/admin-drift-client';
import { loadDriftServiceCards } from '@/lib/admin/drift/service-catalog';

const E2E_API_BASE = '/api/e2e/drift';

export function AdminDriftE2eHarness() {
  const serviceCards = loadDriftServiceCards();
  return (
    <div className="space-y-6 p-4" data-testid="admin-drift-e2e-root">
      <h1 className="text-xl font-semibold text-foreground">Drift og helse (e2e)</h1>
      <AdminDriftClient serviceCards={serviceCards} apiBasePath={E2E_API_BASE} />
    </div>
  );
}