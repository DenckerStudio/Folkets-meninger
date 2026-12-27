import { AdminUsersTable } from '@/components/admin/admin-users-table';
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
    <div className="mx-auto max-w-5xl space-y-4 p-4" data-testid="admin-brukere-e2e">
      <h1 className="text-xl font-bold text-foreground">Brukere (E2E)</h1>
      <AdminUsersTable
        usersApiBase="/api/e2e/brukere/users"
        userDetailApiBase="/api/e2e/brukere/users"
      />
    </div>
  );
}