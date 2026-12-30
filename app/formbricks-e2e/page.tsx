import { notFound } from 'next/navigation';
import { FormbricksE2eHarness } from '@/components/formbricks/formbricks-e2e-harness';

export const dynamic = 'force-dynamic';

export default function FormbricksPhase1E2ePage() {
  if (process.env.NEXT_PUBLIC_FM_FORMBRICKS_PHASE1_E2E !== '1') {
    notFound();
  }

  return (
    <main className="mx-auto max-w-lg space-y-8 px-4 py-12" data-testid="formbricks-e2e-page">
      <h1 className="text-xl font-semibold text-foreground">Formbricks fase 1 (e2e)</h1>
      <FormbricksE2eHarness />
    </main>
  );
}