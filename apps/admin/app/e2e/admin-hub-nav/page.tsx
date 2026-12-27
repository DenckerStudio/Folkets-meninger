import { notFound } from 'next/navigation';
import { AdminHubNavE2eHarness } from '@/components/admin/admin-hub-nav-e2e-harness';

export const dynamic = 'force-dynamic';

export default function AdminHubNavE2ePage() {
  if (process.env.FM_ADMIN_NAV_E2E !== '1') {
    notFound();
  }

  return <AdminHubNavE2eHarness />;
}