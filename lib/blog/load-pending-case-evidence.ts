import 'server-only';

import { getAnonSupabase } from '@/lib/supabase';
import { loadOfficialBlogCoverageDetailed } from '@/lib/admin/editorial-insight/load-official-candidates';
import type { BlogCoverageReadIssue } from '@/lib/admin/editorial-insight/official-blog-coverage-scan';
import type { OfficialCaseRow } from '@/lib/admin/editorial-insight/official-candidates';
import { fetchPendingCaseDetail, fetchPendingPrimaryDocument } from './pending-case-source-reader';
import { qualifyPendingCase } from './pending-case-qualification';

async function getCachedCase(id: string): Promise<OfficialCaseRow | null> {
  const { data, error } = await getAnonSupabase().from('stortinget_issues')
    .select('id,title,status,last_updated_at,sak_kind').eq('id', id)
    .abortSignal(AbortSignal.timeout(4500)).maybeSingle();
  if (error) throw new Error('Could not read pending official case cache');
  return data as OfficialCaseRow | null;
}

export function loadPendingCaseEvidence(id: string, options: {onCoverageIssue?:(issue:BlogCoverageReadIssue)=>void} = {}) {
  return qualifyPendingCase(id, {
    getCase: getCachedCase,
    getOfficialCase: fetchPendingCaseDetail,
    getOfficialDocument: fetchPendingPrimaryDocument,
    getCoverage: async () => {
      const coverage=await loadOfficialBlogCoverageDetailed(true);
      if (!coverage.ok) {
        options.onCoverageIssue?.(coverage.issue);
        return null;
      }
      return coverage.posts;
    },
  });
}
