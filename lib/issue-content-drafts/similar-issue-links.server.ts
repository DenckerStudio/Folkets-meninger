import 'server-only';

import { cache } from 'react';
import { getServiceSupabase } from '@/lib/supabase';
import type { OfficialRelatedEvidence } from '@/lib/sak/official-related-evidence';
import {
  buildPublishedSimilarIssueLinks, normalizedSimilarIssueIds, type PublishedSimilarIssueLink,
} from './similar-issue-links';

export type { PublishedSimilarIssueLink } from './similar-issue-links';

export const loadPublishedSimilarIssueLinks = cache(
  async (context: OfficialRelatedEvidence, similarIssueIds: readonly string[]): Promise<PublishedSimilarIssueLink[]> => {
    const ids = normalizedSimilarIssueIds(context.issueId, similarIssueIds);
    if (!ids.length || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return [];
    try {
      const { data, error } = await getServiceSupabase()
        .from('stortinget_issues')
        .select('id, official_id:detail_json->>id, official_title:detail_json->>tittel')
        .in('id', ids).abortSignal(AbortSignal.timeout(2500));
      return error || !Array.isArray(data) ? [] : buildPublishedSimilarIssueLinks(context, ids, data);
    } catch {
      return [];
    }
  },
);
