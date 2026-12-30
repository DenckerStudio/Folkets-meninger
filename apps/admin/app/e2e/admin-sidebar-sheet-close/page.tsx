import { notFound } from 'next/navigation';
import { AdminSidebarSheetCloseE2eHarness } from '@/admin-components/admin-sidebar-sheet-close-e2e-harness';

export const dynamic = 'force-dynamic';

export default function AdminSidebarSheetCloseE2ePage() {
  if (process.env.FM_ADMIN_NAV_E2E !== '1') {
    notFound();
  }

  return <AdminSidebarSheetCloseE2eHarness />;
}