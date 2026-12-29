'use client';

import { AdminE2eShell } from '@/admin-components/admin-e2e-shell';
import AdminStatistikkClient from '../app/dashboard/admin/statistikk/admin-statistikk-client';
import { PageHeader } from '@/components/page-header';

/** Statistikk-skjerm for Playwright (kun når FM_STATISTIKK_E2E=1). */
export function AdminStatistikkE2eHarness({
  initialLegacyFane = null,
}: {
  initialLegacyFane?: string | null;
}) {
  return (
    <AdminE2eShell>
      <div className="min-w-0 max-w-full space-y-6 overflow-x-hidden" data-testid="admin-statistikk-e2e">
        <PageHeader
          as="h1"
          title="Statistikk"
          description="E2E-harness for admin-statistikk."
        />
        <AdminStatistikkClient initialTabId={initialLegacyFane} />
      </div>
    </AdminE2eShell>
  );
}