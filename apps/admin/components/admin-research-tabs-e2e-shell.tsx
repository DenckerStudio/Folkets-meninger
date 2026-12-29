'use client';

import type { ReactNode } from 'react';
import { AdminAppShell } from '@/admin-components/admin-app-shell';

/** fm-admin-skall med sidebar for Research-fane-E2E (FM_ADMIN_RESEARCH_TABS_E2E=1). */
export function AdminResearchTabsE2eShell({ children }: { children: ReactNode }) {
  return (
    <AdminAppShell cmsLink={null} navBadgeCounts={{ godkjenning_pending: 2 }}>
      <div className="mx-auto w-full max-w-6xl" data-testid="research-e2e-admin-shell">
        {children}
      </div>
    </AdminAppShell>
  );
}