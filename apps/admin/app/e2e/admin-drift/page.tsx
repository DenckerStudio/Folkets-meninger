import { notFound } from 'next/navigation';
import { AdminDriftE2eHarness } from '@/admin-components/admin-drift-e2e-harness';
import { isAdminDriftE2eMode } from '@/lib/admin/drift/e2e-mode';

export const dynamic = 'force-dynamic';

export default function AdminDriftE2ePage() {
  if (!isAdminDriftE2eMode()) {
    notFound();
  }
  return <AdminDriftE2eHarness />;
}