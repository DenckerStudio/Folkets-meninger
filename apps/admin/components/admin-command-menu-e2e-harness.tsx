'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AdminAppShell } from '@/admin-components/admin-app-shell';
import type { AdminCommandSearchFetcher } from '@/components/admin/admin-command-menu';
import { adminCommandSearchE2eFixture } from '@/lib/admin/command-search/e2e-fixtures';

const e2eSearchFetcher: AdminCommandSearchFetcher = async (query) =>
  adminCommandSearchE2eFixture(query);

function NavigationLandmark() {
  const params = useSearchParams();
  const kind = params.get('navigasjon')?.trim();
  const id = params.get('id')?.trim();
  if (!kind || !id) return null;
  return (
    <p className="mt-4 rounded-lg border border-border bg-muted/30 p-4 text-sm" data-testid="command-nav-landmark">
      Navigerte til {kind}: <strong>{id}</strong>
    </p>
  );
}

/** fm-admin-skall for kommandomeny Playwright (kun FM_ADMIN_COMMAND_SEARCH_E2E=1). */
export function AdminCommandMenuE2eHarness() {
  return (
    <AdminAppShell cmsLink={null} commandSearchFetcher={e2eSearchFetcher}>
      <p className="text-sm text-muted-foreground" data-testid="admin-command-menu-e2e">
        Admin kommandomeny (E2E) — bruk søkeknappen i headeren eller ⌘/Ctrl+K.
      </p>
      <Suspense fallback={null}>
        <NavigationLandmark />
      </Suspense>
    </AdminAppShell>
  );
}