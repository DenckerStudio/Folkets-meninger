import { E2eModernization4aClient } from './e2e-modernization-4a-client';
import { isAdminSakPoll4aE2eMode } from '@/lib/admin/sak-poll/e2e-mode';

export const dynamic = 'force-dynamic';

export default function Modernization4aE2ePage() {
  if (!isAdminSakPoll4aE2eMode()) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Denne siden er kun tilgjengelig når FM_ADMIN_MODERNIZATION_4A_E2E=1.
      </p>
    );
  }

  return <E2eModernization4aClient />;
}