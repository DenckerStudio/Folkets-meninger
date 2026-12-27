import { notFound } from 'next/navigation';
import { AdminOversiktE2eHarness } from '@/admin-components/admin-oversikt-e2e-harness';

export const dynamic = 'force-dynamic';

export default function AdminOversiktE2ePage() {
  if (process.env.FM_ADMIN_OVERSIKT_E2E !== '1') {
    notFound();
  }

  return <AdminOversiktE2eHarness />;
}