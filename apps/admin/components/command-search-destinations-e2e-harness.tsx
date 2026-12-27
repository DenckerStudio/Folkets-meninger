'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AdminUsersTable } from '@/components/admin/admin-users-table';
import { AdminHindsightPanel } from '@/components/admin/ops-tools/admin-hindsight-panel';
import { AdminShlinkPanel } from '@/components/admin/ops-tools/admin-shlink-panel';
import type { AdminOpsToolConfig } from '@/lib/admin/ops-tools/admin-ops-tools-config';
import { ADMIN_COMMAND_E2E_IDS } from '@/lib/admin/command-search/e2e-fixtures';
import { parseAdminUsersUrlQuery } from '@/lib/admin/users/user-id-from-query';

const E2E_SHLINK_API = '/api/e2e/command-search/shlink';
const E2E_HINDSIGHT_API = '/api/e2e/command-search/hindsight';
const E2E_USERS_API = '/api/e2e/command-search/users';

const SHLINK_TOOL: AdminOpsToolConfig = {
  id: 'kortlenker',
  label: 'Kortlenker',
  toolName: 'Shlink',
  description: 'E2E — samme panel som i Publiseringsstudio.',
  envVar: 'SHLINK_API_URL',
  panelKind: 'shlink',
  url: 'https://lenke.heyklever.app',
};

const HINDSIGHT_TOOL: AdminOpsToolConfig = {
  id: 'ai-minne',
  label: 'AI-minne',
  toolName: 'Hindsight',
  description: 'E2E — samme panel som på research.',
  envVar: 'HINDSIGHT_API_URL',
  panelKind: 'hindsight',
  url: 'https://hindsight.heyklever.app',
};

function DestinationsBody() {
  const params = useSearchParams();
  const dest = params.get('dest')?.trim() ?? 'shlink';
  const { userId } = parseAdminUsersUrlQuery(params.get('q'));

  if (dest === 'brukere') {
    return (
      <section data-testid="command-dest-brukere">
        <AdminUsersTable
          usersApiBase={E2E_USERS_API}
          userDetailApiBase={E2E_USERS_API}
          initialOpenUserId={userId ?? ADMIN_COMMAND_E2E_IDS.user}
        />
      </section>
    );
  }

  if (dest === 'hindsight') {
    return (
      <section data-testid="command-dest-hindsight">
        <AdminHindsightPanel tool={HINDSIGHT_TOOL} apiBase={E2E_HINDSIGHT_API} />
      </section>
    );
  }

  return (
    <section data-testid="command-dest-shlink">
      <AdminShlinkPanel tool={SHLINK_TOOL} apiBase={E2E_SHLINK_API} />
    </section>
  );
}

/** Ekte admin-paneler med mockede API-er — for CI destinasjonstester. */
export function CommandSearchDestinationsE2eHarness() {
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4" lang="nb-NO">
      <h1 className="text-lg font-semibold">Kommandomeny — destinasjoner (E2E)</h1>
      <Suspense
        fallback={
          <p className="text-sm text-muted-foreground" role="status">
            Laster …
          </p>
        }
      >
        <DestinationsBody />
      </Suspense>
    </div>
  );
}