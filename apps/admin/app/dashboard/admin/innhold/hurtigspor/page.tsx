import { HurtigsporClient } from '@/components/admin/hurtigspor/hurtigspor-client';
import { requireAdminPage } from '@/lib/admin/gate';
import { routes } from '@/lib/routes';

export default async function HurtigsporPage({
  searchParams,
}: {
  searchParams: Promise<{ item?: string }>;
}) {
  await requireAdminPage(routes.adminHurtigspor);
  const params = await searchParams;
  return <HurtigsporClient initialItemId={params.item ?? null} />;
}