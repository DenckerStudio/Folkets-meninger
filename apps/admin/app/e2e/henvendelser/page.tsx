import { AdminE2eShell } from '@/admin-components/admin-e2e-shell';
import { AdminHenvendelserClient } from '@/components/admin/henvendelser/admin-henvendelser-client';
import { isHenvendelserE2eMode } from '@/lib/admin/henvendelser/e2e-mode';

export const dynamic = 'force-dynamic';

export default function HenvendelserE2EPage() {
  if (!isHenvendelserE2eMode()) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Denne siden er kun tilgjengelig når FM_ADMIN_HENVENDELSER_E2E=1.
      </p>
    );
  }

  return (
    <AdminE2eShell>
      <AdminHenvendelserClient
        apiInnspillBase="/api/e2e/henvendelser/innspill"
        apiKontaktBase="/api/e2e/henvendelser/kontakt"
        apiInnspillDraftsBase="/api/e2e/henvendelser/innspill/drafts"
      />
    </AdminE2eShell>
  );
}