import 'server-only';

import { cache } from 'react';
import { resolveSakTitleDisplay, resolveStortingetOfficialTitle } from '@/lib/sak/sak-title-display';
import { routes } from '@/lib/routes';
import { getServiceSupabase } from '@/lib/supabase';

export type PublishedSimilarIssueLink = {
  id: string;
  href: string;
  title: string;
};

export const loadPublishedSimilarIssueLinks = cache(
  async (similarIssueIds: readonly string[]): Promise<PublishedSimilarIssueLink[]> => {
    const ids = [...new Set(similarIssueIds.map((id) => id.trim()).filter(Boolean))].slice(0, 5);
    if (ids.length === 0) return [];
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return [];
    }

    try {
      const service = getServiceSupabase();
      const { data, error } = await service
        .from('stortinget_issues')
        .select('id, title, short_title, tittel:detail_json->>tittel')
        .in('id', ids);

      if (error || !data) return [];

      const byId = new Map<string, PublishedSimilarIssueLink>();
      for (const row of data) {
        const id = typeof row.id === 'string' ? row.id.trim() : '';
        if (!id) continue;
        const official = resolveStortingetOfficialTitle({
          tittel: typeof row.tittel === 'string' ? row.tittel : null,
          sakTitle: typeof row.title === 'string' ? row.title : null,
        });
        const shortTitle =
          typeof row.short_title === 'string' ? row.short_title.trim() || null : null;
        const display = resolveSakTitleDisplay({ shortTitle, officialTitle: official });
        const title = display.heading || official || id;
        byId.set(id, { id, href: routes.sak(id), title });
      }

      return ids
        .map((id) => byId.get(id))
        .filter((link): link is PublishedSimilarIssueLink => link != null);
    } catch {
      return [];
    }
  },
);