import { AdminMobilePhase1E2eHarness } from '@/admin-components/admin-mobile-phase1-e2e-harness';
import { isAdminMobilePhase1E2eMode } from '@/lib/admin/mobile-phase1/e2e-mode';

export const dynamic = 'force-dynamic';

export default function AdminMobilePhase1E2EPage() {
  if (!isAdminMobilePhase1E2eMode()) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Denne siden er kun tilgjengelig når FM_ADMIN_MOBILE_PHASE1_E2E=1.
      </p>
    );
  }

  return <AdminMobilePhase1E2eHarness />;
}