'use client';

import { AdminAppShell } from '@/admin-components/admin-app-shell';

/** Minimal fm-admin-skall for Playwright (kun når FM_ADMIN_NAV_E2E=1). */
export function AdminHubNavE2eHarness() {
  return (
    <AdminAppShell cmsLink={null}>
      <p className="text-sm text-muted-foreground" data-testid="admin-hub-nav-e2e">
        Admin hub navigasjon (E2E)
      </p>
    </AdminAppShell>
  );
}