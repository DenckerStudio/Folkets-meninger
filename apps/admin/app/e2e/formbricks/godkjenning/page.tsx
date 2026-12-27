import { FormbricksE2eGodkjenningClient } from '@/components/admin/formbricks-e2e-godkjenning-client';
import { isFormbricksE2eMode } from '@/lib/admin/formbricks/e2e-mode';

export const dynamic = 'force-dynamic';

export default function FormbricksE2eGodkjenningPage() {
  if (!isFormbricksE2eMode()) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Denne siden er kun tilgjengelig når FM_FORMBRICKS_E2E=1.
      </p>
    );
  }

  return <FormbricksE2eGodkjenningClient />;
}