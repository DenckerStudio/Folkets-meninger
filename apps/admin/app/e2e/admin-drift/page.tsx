import { notFound } from 'next/navigation';
import { AdminDriftE2eHarness } from '@/admin-components/admin-drift-e2e-harness';
import { isAdminDriftE2eMode } from '@/lib/admin/drift/e2e-mode';

export const dynamic = 'force-dynamic';

type PageProps = {
  searchParams: Promise<{ beszel?: string }>;
};

export default async function AdminDriftE2ePage({ searchParams }: PageProps) {
  if (!isAdminDriftE2eMode()) {
    notFound();
  }
  const params = await searchParams;
  const beszelVariant = params.beszel === 'fail' ? 'fail' : 'ok';
  return <AdminDriftE2eHarness beszelVariant={beszelVariant} />;
}