import { loadAdminOpsToolsForPlacement } from '@/lib/admin/ops-tools/placements';

export type ResearchHubTab = 'oppfanget' | 'temaer' | 'debatt' | 'ai-minne' | 'sakssok';
export type ResearchLayoutTab = ResearchHubTab | 'argumentkart';
import type { AdminOpsToolId } from '@/lib/admin/ops-tools/admin-ops-tools-config';
import { isRedditTemaerView } from '@/lib/reddit-signals/query';

function isSakssokView(params: Record<string, string | string[] | undefined>): boolean {
  return params.view === 'sakssok';
}

function readResearchOpsTab(
  params: Record<string, string | string[] | undefined>,
  key = 'verktoy',
): AdminOpsToolId | null {
  const tools = loadAdminOpsToolsForPlacement('research');
  const ids = new Set(tools.map((tool) => tool.id));
  const raw = params[key];
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
  if (value && ids.has(value as AdminOpsToolId)) {
    return value as AdminOpsToolId;
  }
  return null;
}

/** Resolver aktiv Research-fane fra URL (fm-admin hub). */
export function resolveResearchHubTab(
  params: Record<string, string | string[] | undefined>,
  options?: { pathname?: string },
): ResearchLayoutTab {
  const pathname = options?.pathname ?? '';
  if (pathname.includes('/research/argumentkart')) {
    return 'argumentkart';
  }
  if (pathname.includes('/research/debate-utkast')) {
    return 'debatt';
  }
  if (isSakssokView(params)) {
    return 'sakssok';
  }
  if (isRedditTemaerView(params)) {
    return 'temaer';
  }
  if (readResearchOpsTab(params) === 'ai-minne') {
    return 'ai-minne';
  }
  return 'oppfanget';
}