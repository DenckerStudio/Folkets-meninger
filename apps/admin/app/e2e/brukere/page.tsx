import { AdminE2eShell } from '@/admin-components/admin-e2e-shell';
import AdminBrukereClient from '../../dashboard/admin/brukere/admin-brukere-client';
import { isBrukereDetailE2eMode } from '@/lib/admin/henvendelser/e2e-mode';

export const dynamic = 'force-dynamic';

export default function BrukereE2EPage() {
  if (!isBrukereDetailE2eMode()) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Denne siden er kun tilgjengelig når FM_ADMIN_BRUKERE_E2E=1.
      </p>
    );
  }

  return (
    <AdminE2eShell>
      <div data-testid="admin-brukere-e2e">
        <AdminBrukereClient
          usersApiBase="/api/e2e/brukere/users"
          userDetailApiBase="/api/e2e/brukere/users"
        />
      </div>
    </AdminE2eShell>
  );
}