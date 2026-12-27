import { AdminFormbricksPanel } from '@/components/admin/ops-tools/admin-formbricks-panel';
import { isFormbricksE2eMode } from '@/lib/admin/formbricks/e2e-mode';
import type { AdminOpsToolConfig } from '@/lib/admin/ops-tools/admin-ops-tools-config';

const E2E_TOOL: AdminOpsToolConfig = {
  id: 'undersokelser',
  label: 'Undersøkelser',
  toolName: 'Formbricks',
  description: 'E2E-harness for Formbricks-panel.',
  envVar: 'FORMBRICKS_APP_URL',
  panelKind: 'formbricks',
  url: 'https://svar.heyklever.app',
};

export default function FormbricksE2EPage() {
  if (!isFormbricksE2eMode()) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Denne siden er kun tilgjengelig når FM_FORMBRICKS_E2E=1.
      </p>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4">
      <h1 className="text-xl font-bold">Formbricks E2E</h1>
      <AdminFormbricksPanel tool={E2E_TOOL} apiBase="/api/e2e/formbricks" />
    </div>
  );
}