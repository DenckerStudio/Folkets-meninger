'use client';

import { AdminDagensGjoremalDashboard } from '@/components/admin/oversikt/admin-dagens-gjoremal-dashboard';

/** E2E-harness uten innlogging — API mockes i Playwright. */
export function AdminOversiktE2eHarness() {
  return (
    <div className="min-h-screen bg-background p-4" data-testid="admin-oversikt-e2e">
      <AdminDagensGjoremalDashboard fetchPath="/api/admin/oversikt" />
    </div>
  );
}