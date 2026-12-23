import 'server-only';

import { getServiceSupabase } from '@/lib/supabase';
import { VALGOMAT_PUBLIC_DECK_ISSUE_IDS } from '@/lib/valgomat/public-deck';
import { isValgomatPartyVoteIssueId, normalizeValgomatIssueId } from '@/lib/valgomat/issue-id';

export const SAMMENLIGN_MAX_ISSUES = 24;

export type SammenlignIssueRef = {
  issueId: string;
  title: string;
};

function hasServiceSupabase(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
}

async function loadRecentIssueRefsFromDb(limit: number): Promise<SammenlignIssueRef[]> {
  if (!hasServiceSupabase()) return [];

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('stortinget_issues')
    .select('id, title')
    .eq('ferdigbehandlet', true)
    .order('last_synced_at', { ascending: false })
    .limit(limit);

  if (error || !data?.length) return [];

  const out: SammenlignIssueRef[] = [];
  for (const row of data) {
    const id = normalizeValgomatIssueId(String((row as { id: string }).id));
    if (!id || !isValgomatPartyVoteIssueId(id)) continue;
    const titleRaw = (row as { title?: string | null }).title;
    out.push({
      issueId: id,
      title: typeof titleRaw === 'string' && titleRaw.trim() ? titleRaw.trim() : `Sak ${id}`,
    });
  }
  return out;
}

export async function loadSammenlignIssueCorpus(maxIssues = SAMMENLIGN_MAX_ISSUES): Promise<SammenlignIssueRef[]> {
  const curated = VALGOMAT_PUBLIC_DECK_ISSUE_IDS.map((id) => normalizeValgomatIssueId(id)).filter(
    (id): id is string => Boolean(id && isValgomatPartyVoteIssueId(id)),
  );

  const fromDb = await loadRecentIssueRefsFromDb(maxIssues);
  const byId = new Map<string, SammenlignIssueRef>();

  for (const id of curated) {
    byId.set(id, { issueId: id, title: `Sak ${id}` });
  }
  for (const row of fromDb) {
    if (!byId.has(row.issueId)) byId.set(row.issueId, row);
    else if (row.title) byId.set(row.issueId, row);
  }

  const merged = [...byId.values()].slice(0, maxIssues);

  if (merged.length === 0 || !hasServiceSupabase()) {
    return merged;
  }

  const missingTitles = merged.filter((row) => row.title.startsWith('Sak ')).map((row) => row.issueId);
  if (missingTitles.length === 0) return merged;

  const service = getServiceSupabase();
  const { data } = await service.from('stortinget_issues').select('id, title').in('id', missingTitles);
  const titleById = new Map<string, string>();
  for (const row of data ?? []) {
    const id = String((row as { id: string }).id);
    const title = (row as { title?: string }).title;
    if (typeof title === 'string' && title.trim()) titleById.set(id, title.trim());
  }

  return merged.map((row) => ({
    issueId: row.issueId,
    title: titleById.get(row.issueId) ?? row.title,
  }));
}