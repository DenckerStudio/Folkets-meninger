'use client';

import { AdminE2eShell } from '@/admin-components/admin-e2e-shell';
import { AdminDagensGjoremalDashboard } from '@/components/admin/oversikt/admin-dagens-gjoremal-dashboard';

/** E2E-harness uten innlogging — API mockes i Playwright. */
export function AdminOversiktE2eHarness() {
  return (
    <AdminE2eShell>
      <div data-testid="admin-oversikt-e2e">
        <AdminDagensGjoremalDashboard fetchPath="/api/admin/oversikt" />
      </div>
    </AdminE2eShell>
  );
}