import 'server-only';

import { cache } from 'react';
import { pickPublishedIssueTranslations } from '@/lib/issue-translations/pick-published-translations';
import type { PublishedIssueTranslation } from '@/lib/issue-translations/types';
import { getServiceSupabase } from '@/lib/supabase';

export type PublishedIssueTranslations = {
  publishedNb: PublishedIssueTranslation | null;
  publishedNn: PublishedIssueTranslation | null;
};

export const getPublishedIssueTranslations = cache(
  async (issueId: string): Promise<PublishedIssueTranslations> => {
    const id = issueId.trim();
    if (!id) {
      return { publishedNb: null, publishedNn: null };
    }
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return { publishedNb: null, publishedNn: null };
    }

    try {
      const service = getServiceSupabase();
      const { data, error } = await service
        .from('issue_translations')
        .select('lang, title, summary, published')
        .eq('issue_id', id);

      if (error || !data) {
        return { publishedNb: null, publishedNn: null };
      }

      return pickPublishedIssueTranslations(data);
    } catch {
      return { publishedNb: null, publishedNn: null };
    }
  },
);