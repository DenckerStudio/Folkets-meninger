import { notFound } from 'next/navigation';
import { AdminResearchTabsE2eHarness } from '@/admin-components/admin-research-tabs-e2e-harness';
import type { ResearchLayoutTab } from '@/lib/admin/research/hub-tab';

export const dynamic = 'force-dynamic';

const VALID: ResearchLayoutTab[] = [
  'sakssok',
  'temaer',
  'oppfanget',
  'debatt',
  'ai-minne',
  'argumentkart',
];

function parseTab(
  params: Record<string, string | string[] | undefined>,
): ResearchLayoutTab {
  const raw = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const tab = raw?.trim();
  if (tab && (VALID as string[]).includes(tab)) {
    return tab as ResearchLayoutTab;
  }
  return 'oppfanget';
}

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminResearchTabsE2ePage({ searchParams }: PageProps) {
  if (process.env.FM_ADMIN_RESEARCH_TABS_E2E !== '1') {
    notFound();
  }
  const params = await searchParams;
  const active = parseTab(params);
  return <AdminResearchTabsE2eHarness active={active} />;
}