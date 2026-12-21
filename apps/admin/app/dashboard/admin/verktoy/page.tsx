import { Suspense } from 'react';
import { PageHeader } from '@/components/page-header';
import { requireAdminPage } from '@/lib/admin/gate';
import {
  loadAdminOpsToolsForPage,
  resolveAdminOpsToolTabId,
} from '@/lib/admin/ops-tools/admin-ops-tools-config';
import { routes } from '@/lib/routes';
import AdminVerktoyClient from './admin-verktoy-client';

export const dynamic = 'force-dynamic';

function readTabParam(
  searchParams: Record<string, string | string[] | undefined>,
): string | null {
  const raw = searchParams.tab;
  if (typeof raw === 'string') return raw.trim() || null;
  if (Array.isArray(raw) && typeof raw[0] === 'string') return raw[0].trim() || null;
  return null;
}

export default async function AdminVerktoyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage(routes.adminVerktoy);
  const tools = loadAdminOpsToolsForPage();
  const tabParam = readTabParam(await searchParams);
  const initialTabId = resolveAdminOpsToolTabId(tabParam, tools);

  return (
    <div className="space-y-8">
      <PageHeader
        as="h1"
        title="Drift & verktøy"
        description="Selvhostede verktøy for drift, overvåkning og publisering — kun synlig for administratorer."
      />
      <Suspense
        fallback={<p className="text-sm text-muted-foreground">Laster driftsverktøy …</p>}
      >
        <AdminVerktoyClient tools={tools} initialTabId={initialTabId} />
      </Suspense>
    </div>
  );
}