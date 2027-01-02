import 'server-only';

import { getCmsEditorKey, payloadFetchList } from '@/lib/cms/payload-client';
import { getAnonSupabase } from '@/lib/supabase';
import { scanOfficialBlogCoverage, type BlogCoverageReadIssue } from './official-blog-coverage-scan';
import {
  buildOfficialEditorialCandidates,
  OFFICIAL_CASE_LIMIT, OFFICIAL_CASE_LOOKBACK_DAYS,
  OFFICIAL_HEARING_LIMIT, OFFICIAL_HEARING_LOOKAHEAD_DAYS, OFFICIAL_HEARING_CACHE_MAX_AGE_DAYS,
  type LinkedBlogCoverageRow, type OfficialCaseRow, type OfficialHearingRow,
} from './official-candidates';

const DAY_MS = 86_400_000;
export async function loadOfficialBlogCoverageDetailed(includeIdentity = false) {
  const apiKey = getCmsEditorKey();
  if (!apiKey) return {ok:false as const,issue:{code:'editor_not_configured'} satisfies BlogCoverageReadIssue};
  try {
    return await scanOfficialBlogCoverage(query => payloadFetchList<LinkedBlogCoverageRow>('posts',query,{apiKey,revalidate:0}),includeIdentity);
  } catch {
    return {ok:false as const,issue:{code:'unexpected_row'} satisfies BlogCoverageReadIssue};
  }
}

export async function loadOfficialBlogCoverage(includeIdentity = false): Promise<LinkedBlogCoverageRow[] | null> {
  const result = await loadOfficialBlogCoverageDetailed(includeIdentity);
  return result.ok ? result.posts : null;
}

async function loadCases(now: Date): Promise<OfficialCaseRow[] | null> {
  try {
    const { data, error } = await getAnonSupabase().from('stortinget_issues')
      .select('id,title,status,last_updated_at,sak_kind')
      .in('status', ['pending', 'closed'])
      .not('title', 'is', null)
      .not('sak_kind', 'is', null)
      .gte('last_updated_at', new Date(now.getTime() - OFFICIAL_CASE_LOOKBACK_DAYS * DAY_MS).toISOString())
      .lte('last_updated_at', now.toISOString())
      .order('last_updated_at', { ascending: false }).order('id')
      .limit(OFFICIAL_CASE_LIMIT).abortSignal(AbortSignal.timeout(4500));
    return error || !Array.isArray(data) ? null : data as OfficialCaseRow[];
  } catch {
    return null;
  }
}

async function loadHearings(now: Date): Promise<OfficialHearingRow[] | null> {
  try {
    const { data, error } = await getAnonSupabase().from('stortinget_hearings')
      .select('id,tittel,horing_status,innspillsfrist,last_synced_at')
      .eq('horing_status', 'Aktiv')
      .gt('innspillsfrist', now.toISOString())
      .lte('innspillsfrist', new Date(now.getTime() + OFFICIAL_HEARING_LOOKAHEAD_DAYS * DAY_MS).toISOString())
      .gte('last_synced_at', new Date(now.getTime() - OFFICIAL_HEARING_CACHE_MAX_AGE_DAYS * DAY_MS).toISOString())
      .order('innspillsfrist').order('id')
      .limit(OFFICIAL_HEARING_LIMIT).abortSignal(AbortSignal.timeout(4500));
    return error || !Array.isArray(data) ? null : data as OfficialHearingRow[];
  } catch {
    return null;
  }
}

export async function loadOfficialEditorialCandidates() {
  const now = new Date();
  const [cases, hearings, posts] = await Promise.all([
    loadCases(now), loadHearings(now), loadOfficialBlogCoverage(),
  ]);
  return {
    candidates: buildOfficialEditorialCandidates({ cases: cases ?? [], hearings: hearings ?? [], posts, now }),
    casesAvailable: cases !== null,
    hearingsAvailable: hearings !== null,
    coverageAvailable: posts !== null,
  };
}
