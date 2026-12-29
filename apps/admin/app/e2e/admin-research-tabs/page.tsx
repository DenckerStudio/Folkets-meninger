import { notFound } from 'next/navigation';
import { renderResearchE2eHub } from '../../../lib/research-e2e-hub';
import { AdminResearchTabsE2eShell } from '@/admin-components/admin-research-tabs-e2e-shell';
import type { ResearchLayoutTab } from '@/lib/admin/research/hub-tab';
import { isResearchTabsE2eMode } from '@/lib/admin/research/tabs-e2e-mode';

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
  if (!isResearchTabsE2eMode()) {
    notFound();
  }
  const params = await searchParams;
  const active = parseTab(params);
  const content = await renderResearchE2eHub(active, params);
  return <AdminResearchTabsE2eShell>{content}</AdminResearchTabsE2eShell>;
}