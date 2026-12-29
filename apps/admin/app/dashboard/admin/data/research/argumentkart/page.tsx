import AdminArgumentkartClient from './admin-argumentkart-client';
import { ResearchLayoutShell } from '@/components/admin/research-layout-shell';
import { requireAdminPage } from '@/lib/admin/gate';
import {
  adminArgumentMapsNotReady,
  loadAdminResearchArgumentMapsView,
} from '@/lib/admin/research/argument-maps/service';
import { routes } from '@/lib/routes';

export const dynamic = 'force-dynamic';

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function pickQuery(
  params: Record<string, string | string[] | undefined>,
  key: string,
): string | null {
  const raw = params[key];
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  return null;
}

export default async function AdminResearchArgumentkartPage({ searchParams }: PageProps) {
  await requireAdminPage(routes.adminResearchArgumentkart);

  const params = await searchParams;
  const theme = pickQuery(params, 'tema');
  const weekStart = pickQuery(params, 'uke');

  let view = adminArgumentMapsNotReady;
  try {
    view = await loadAdminResearchArgumentMapsView({ theme, weekStart });
  } catch {
    view = adminArgumentMapsNotReady;
  }

  return (
    <ResearchLayoutShell active="argumentkart">
      <div data-testid="research-argumentkart-root">
        <AdminArgumentkartClient initialView={view} embeddedInShell />
      </div>
    </ResearchLayoutShell>
  );
}