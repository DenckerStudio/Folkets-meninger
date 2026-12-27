'use client';

import { AdminAppShell } from '@/admin-components/admin-app-shell';
import { AdminMobileDraftActions } from '@/components/admin/admin-mobile-draft-actions';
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

      <section className="mt-8 space-y-2 md:hidden" data-testid="e2e-draft-actions-fixture">
        <label htmlFor="e2e-note-field" className="text-sm font-medium text-foreground">
          Notat (E2E)
        </label>
        <textarea
          id="e2e-note-field"
          data-testid="e2e-note-field"
          className="w-full min-h-24 rounded-xl border border-border bg-card px-3 py-2 text-sm"
          defaultValue="Nederste felt — skal ikke dekkes av handlingsfelt"
        />
        <AdminMobileDraftActions>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="min-h-11 rounded-lg border border-border bg-card text-sm font-medium"
            >
              Godkjenn
            </button>
            <button
              type="button"
              className="min-h-11 rounded-lg border border-border bg-card text-sm font-medium"
            >
              Avvis
            </button>
          </div>
          <div className="flex flex-col-reverse gap-2">
            <button
              type="button"
              className="min-h-11 rounded-lg border border-border bg-card text-sm font-medium"
            >
              Hopp over
            </button>
            <button
              type="button"
              className="min-h-11 rounded-lg bg-brand text-sm font-medium text-brand-foreground"
            >
              Lagre
            </button>
          </div>
        </AdminMobileDraftActions>
      </section>
    </AdminAppShell>
  );
}