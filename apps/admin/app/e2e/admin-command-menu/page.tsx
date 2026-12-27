import { notFound } from 'next/navigation';
import { AdminCommandMenuE2eHarness } from '@/admin-components/admin-command-menu-e2e-harness';
import { isAdminCommandSearchE2eMode } from '@/lib/admin/command-search/e2e-mode';

export const dynamic = 'force-dynamic';

export default function AdminCommandMenuE2ePage() {
  if (!isAdminCommandSearchE2eMode()) {
    notFound();
  }

  return <AdminCommandMenuE2eHarness />;
}