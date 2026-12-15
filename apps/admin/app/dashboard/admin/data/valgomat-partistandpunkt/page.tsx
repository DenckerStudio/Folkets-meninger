import AdminValgomatHubClient from './admin-valgomat-hub-client';
import { parseValgomatAdminView } from './valgomat-admin-view';
import { requireAdminPage } from '@/lib/admin/gate';
import { parseValgomatPartyPositionListQuery } from '@/lib/valgomat/party-positions/admin-schema';
import { listValgomatPartyPositionsForAdmin } from '@/lib/valgomat/party-positions/admin-service';
import { parseValgomatPastanderAdminListQuery } from '@/lib/valgomat/party-positions/pastander-admin-schema';
import { listValgomatPastanderForAdmin } from '@/lib/valgomat/party-positions/pastander-admin-service';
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
  const view = parseValgomatAdminView(queryValue(params.vis));

  const partyParsed = parseValgomatPartyPositionListQuery({
    status: queryValue(params.status),
    parti_id: queryValue(params.parti_id),
    q: queryValue(params.q),
    limit: queryValue(params.limit),
  });
  if (!partyParsed.ok) {
    notFound();
  }

  const pastanderParsed = parseValgomatPastanderAdminListQuery({
    aktiv: queryValue(params.aktiv),
    stortinget_issue_id: queryValue(params.stortinget_issue_id),
    q: queryValue(params.pastander_q),
    limit: queryValue(params.pastander_limit),
    offset: queryValue(params.pastander_offset),
  });
  if (!pastanderParsed.ok) {
    notFound();
  }

  const [partyResult, pastanderResult] = await Promise.all([
    listValgomatPartyPositionsForAdmin(partyParsed.input),
    listValgomatPastanderForAdmin(pastanderParsed.input),
  ]);

  if (!partyResult.ok) {
    throw new Error(partyResult.error);
  }
  if (!pastanderResult.ok) {
    throw new Error(pastanderResult.error);
  }

  return (
    <AdminValgomatHubClient
      view={view}
      partyPositions={partyResult.payload}
      partyPositionStatus={partyParsed.input.status}
      partyPositionPartiId={partyParsed.input.parti_id ?? ''}
      partyPositionQ={partyParsed.input.q ?? ''}
      pastander={pastanderResult.payload}
      pastanderAktiv={pastanderParsed.input.aktiv}
      pastanderQ={pastanderParsed.input.q ?? ''}
    />
  );
}