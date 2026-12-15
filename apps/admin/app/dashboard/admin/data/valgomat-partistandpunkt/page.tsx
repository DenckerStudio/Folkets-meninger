import AdminValgomatPartistandpunktClient from './admin-valgomat-partistandpunkt-client';
import { requireAdminPage } from '@/lib/admin/gate';
import { parseValgomatPartyPositionListQuery } from '@/lib/valgomat/party-positions/admin-schema';
import { listValgomatPartyPositionsForAdmin } from '@/lib/valgomat/party-positions/admin-service';
import { routes } from '@/lib/routes';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function queryValue(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export default async function AdminValgomatPartistandpunktPage({ searchParams }: PageProps) {
  await requireAdminPage(routes.adminValgomatPartistandpunkt);

  const params = await searchParams;
  const parsed = parseValgomatPartyPositionListQuery({
    status: queryValue(params.status),
    parti_id: queryValue(params.parti_id),
    q: queryValue(params.q),
    limit: queryValue(params.limit),
  });

  if (!parsed.ok) {
    notFound();
  }

  const result = await listValgomatPartyPositionsForAdmin(parsed.input);
  if (!result.ok) {
    throw new Error(result.error);
  }

  return (
    <AdminValgomatPartistandpunktClient
      initialData={result.payload}
      initialStatus={parsed.input.status}
      initialPartiId={parsed.input.parti_id ?? ''}
      initialQ={parsed.input.q ?? ''}
    />
  );
}