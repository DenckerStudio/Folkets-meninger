import { fetchEditorialQueueItems } from '@/lib/admin/redaksjonspult/fetch-queue';
import { EDITORIAL_CONTENT_TYPE_LABELS } from '@/lib/admin/redaksjonspult/types';
import {
  ADMIN_COMMAND_SEARCH_LIMIT_PER_GROUP,
  type AdminCommandSearchHit,
  type AdminCommandSearchSourceError,
} from '@/lib/admin/command-search/types';

function matchesDraftQuery(haystack: string, query: string): boolean {
  return haystack.toLocaleLowerCase('nb-NO').includes(query.toLocaleLowerCase('nb-NO'));
}

export async function searchAdminCommandDrafts(
  query: string,
): Promise<{ hits: AdminCommandSearchHit[]; error: AdminCommandSearchSourceError | null }> {
  try {
    const items = await fetchEditorialQueueItems({
      includeExpiredBlog: true,
      includeAvvistBlog: true,
    });

    const hits = items
      .filter((item) => {
        const blob = [item.title, item.ingress ?? '', item.contentId, item.hint ?? ''].join(' ');
        return matchesDraftQuery(blob, query);
      })
      .slice(0, ADMIN_COMMAND_SEARCH_LIMIT_PER_GROUP)
      .map(
        (item): AdminCommandSearchHit => ({
          id: `utkast:${item.key}`,
          group: 'utkast',
          title: item.title,
          subtitle: EDITORIAL_CONTENT_TYPE_LABELS[item.contentType],
          href: item.reviewHref,
        }),
      );

    return { hits, error: null };
  } catch {
    return {
      hits: [],
      error: { source: 'utkast', message: 'Kunne ikke søke i utkastkøen' },
    };
  }
}