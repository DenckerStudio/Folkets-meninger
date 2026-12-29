import { notFound, redirect } from 'next/navigation';
import { AdminStatistikkE2eHarness } from '@/admin-components/admin-statistikk-e2e-harness';

export const dynamic = 'force-dynamic';

export default async function AdminStatistikkE2ePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.FM_STATISTIKK_E2E !== '1') {
    notFound();
  }
  const resolved = await searchParams;
  const faneRaw = Array.isArray(resolved.fane) ? resolved.fane[0] : resolved.fane;

  if (faneRaw?.trim() === 'feil') {
    redirect('/e2e/admin-drift#admin-drift-glitchtip');
  }

  return <AdminStatistikkE2eHarness initialLegacyFane={faneRaw ?? null} />;
}