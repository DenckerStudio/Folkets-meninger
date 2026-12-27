import { Suspense } from 'react';
import { requireAdminPage } from '@/lib/admin/gate';
import { routes } from '@/lib/routes';
import AdminBrukereClient from './admin-brukere-client';

export const dynamic = 'force-dynamic';

export default async function AdminBrukerePage() {
  await requireAdminPage(routes.adminBrukere);
  return (
    <Suspense
      fallback={
        <p className="text-sm text-muted-foreground" role="status">
          Laster brukere …
        </p>
      }
    >
      <AdminBrukereClient />
    </Suspense>
  );
}
