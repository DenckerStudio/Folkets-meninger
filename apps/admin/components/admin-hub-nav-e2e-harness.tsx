'use client';

import { AdminAppShell } from '@/admin-components/admin-app-shell';
import { AdminResponsiveDataTable } from '@/components/admin/responsive-data-table';

const DEMO_ROWS = [
  { id: '1', name: 'Eksempel A', status: 'Venter' },
  { id: '2', name: 'Eksempel B', status: 'Klar' },
];

/** Minimal fm-admin-skall for Playwright (kun når FM_ADMIN_NAV_E2E=1). */
export function AdminHubNavE2eHarness() {
  return (
    <AdminAppShell cmsLink={null} navBadgeCounts={{ godkjenning_pending: 3 }}>
      <p className="text-sm text-muted-foreground" data-testid="admin-hub-nav-e2e">
        Admin hub navigasjon (E2E)
      </p>
      <AdminResponsiveDataTable
        data-testid="admin-responsive-table-e2e"
        rows={DEMO_ROWS}
        getRowKey={(row) => row.id}
        columns={[
          {
            id: 'name',
            header: 'Navn',
            mobileLabel: 'Navn',
            cell: (row) => row.name,
          },
          {
            id: 'status',
            header: 'Status',
            mobileLabel: 'Status',
            cell: (row) => row.status,
          },
        ]}
      />
    </AdminAppShell>
  );
}