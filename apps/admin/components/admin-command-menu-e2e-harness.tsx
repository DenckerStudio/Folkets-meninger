'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AdminAppShell } from '@/admin-components/admin-app-shell';
import type {
  AdminCommandQuickActionFetcher,
  AdminCommandSearchFetcher,
} from '@/components/admin/admin-command-menu';
import { adminCommandSearchE2eFixture } from '@/lib/admin/command-search/e2e-fixtures';

const e2eSearchFetcher: AdminCommandSearchFetcher = async (query) =>
  adminCommandSearchE2eFixture(query);

const e2eQuickActionFetcher: AdminCommandQuickActionFetcher = async (actionId) => {
  const res = await fetch('/api/e2e/command-search/actions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: actionId }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    message?: string;
    href?: string;
    error?: string;
  };
  if (!res.ok) {
    return { ok: false, error: data.error ?? 'Handlingen feilet.' };
  }
  return { ok: true, message: data.message ?? 'Ferdig.', href: data.href };
};

function NavigationLandmark() {
  const params = useSearchParams();
  const kind = params.get('navigasjon')?.trim();
  const id = params.get('id')?.trim();
  const handling = params.get('handling')?.trim();
  const canonical = params.get('canonical')?.trim();
  if (!kind) return null;
  if (handling) {
    return (
      <p
        className="mt-4 rounded-lg border border-border bg-muted/30 p-4 text-sm"
        data-testid="command-nav-landmark"
      >
        Hurtighandling {handling}
        {canonical ? (
          <>
            {' '}
            → <code className="text-xs">{canonical}</code>
          </>
        ) : null}
      </p>
    );
  }
  if (!id) return null;
  return (
    <p className="mt-4 rounded-lg border border-border bg-muted/30 p-4 text-sm" data-testid="command-nav-landmark">
      Navigerte til {kind}: <strong>{id}</strong>
    </p>
  );
}

/** fm-admin-skall for kommandomeny Playwright (kun FM_ADMIN_COMMAND_SEARCH_E2E=1). */
export function AdminCommandMenuE2eHarness() {
  return (
    <AdminAppShell
      cmsLink={null}
      commandSearchFetcher={e2eSearchFetcher}
      commandQuickActionFetcher={e2eQuickActionFetcher}
    >
      <p className="text-sm text-muted-foreground" data-testid="admin-command-menu-e2e">
        Admin kommandomeny (E2E) — bruk søkeknappen i headeren eller ⌘/Ctrl+K.
      </p>
      <Suspense fallback={null}>
        <NavigationLandmark />
      </Suspense>
    </AdminAppShell>
  );
}