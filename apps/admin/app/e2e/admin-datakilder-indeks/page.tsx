import { notFound } from 'next/navigation';
import { AdminDatakilderIndeksE2eHarness } from '@/admin-components/admin-datakilder-indeks-e2e-harness';
import { isAdminDatakilderIndeksE2eMode } from '@/lib/admin/datakilder-indeks/e2e-mode';

export const dynamic = 'force-dynamic';

type PageProps = {
  searchParams: Promise<{ fane?: string; fixture?: string }>;
};

export default async function AdminDatakilderIndeksE2ePage({ searchParams }: PageProps) {
  if (!isAdminDatakilderIndeksE2eMode()) {
    notFound();
  }
  const params = await searchParams;
  return <AdminDatakilderIndeksE2eHarness fane={params.fane ?? null} unavailable={params.fixture === 'unavailable'} />;
}