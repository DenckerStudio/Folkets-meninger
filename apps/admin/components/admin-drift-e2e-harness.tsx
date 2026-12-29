'use client';

import { AdminE2eShell } from '@/admin-components/admin-e2e-shell';
import { AdminDriftClient } from '../app/dashboard/admin/drift/admin-drift-client';
import {
  adminDriftE2eBeszel,
  adminDriftE2eBeszelFailure,
  adminDriftE2eGlitchtip,
  adminDriftE2eGpu,
  adminDriftE2eLocalAi,
  adminDriftE2eN8n,
  adminDriftE2eUptime,
} from '@/lib/admin/drift/e2e-fixtures';
import { loadDriftServiceCards } from '@/lib/admin/drift/service-catalog';

const E2E_API_BASE = '/api/e2e/drift';

type Props = {
  beszelVariant?: 'ok' | 'fail';
};

export function AdminDriftE2eHarness({ beszelVariant = 'ok' }: Props) {
  const serviceCards = loadDriftServiceCards();
  const beszel = beszelVariant === 'fail' ? adminDriftE2eBeszelFailure : adminDriftE2eBeszel;

  return (
    <AdminE2eShell>
      <div className="space-y-6" data-testid="admin-drift-e2e-root">
        <h1 className="text-xl font-semibold text-foreground">Drift og helse</h1>
        <AdminDriftClient
        serviceCards={serviceCards}
        apiBasePath={E2E_API_BASE}
        e2eSeed={{
          uptime: adminDriftE2eUptime,
          glitchtip: adminDriftE2eGlitchtip,
          n8n: adminDriftE2eN8n,
          beszel,
          gpu: adminDriftE2eGpu,
          localAi: adminDriftE2eLocalAi,
        }}
      />
      </div>
    </AdminE2eShell>
  );
}