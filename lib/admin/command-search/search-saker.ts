import { meilisearchSearch, type MeilisearchSearchHit } from '@/lib/meilisearch/client';
import { routes } from '@/lib/routes';
import {
  ADMIN_COMMAND_SEARCH_LIMIT_PER_GROUP,
  type AdminCommandSearchHit,
  type AdminCommandSearchSourceError,
} from '@/lib/admin/command-search/types';

function pickString(obj: Record<string, unknown>, key: string): string {
  const value = obj[key];
  return typeof value === 'string' ? value.trim() : '';
}

function mapSakHit(hit: MeilisearchSearchHit): AdminCommandSearchHit | null {
  const doc = hit as Record<string, unknown>;
  const issueId = pickString(doc, 'source_id') || pickString(doc, 'id');
  if (!issueId) return null;
  const title =
    pickString(doc, 'short_title') || pickString(doc, 'title') || `Stortingssak ${issueId}`;
  const summary = pickString(doc, 'summary');
  return {
    id: `sak:${issueId}`,
    group: 'sak',
    title,
    subtitle: summary ? summary.slice(0, 120) : `Sak ${issueId}`,
    href: routes.adminSakPoll(issueId),
  };
}

export async function searchAdminCommandSaker(
  query: string,
): Promise<{ hits: AdminCommandSearchHit[]; error: AdminCommandSearchSourceError | null }> {
  const search = await meilisearchSearch('stortinget_issues', {
    q: query,
    limit: ADMIN_COMMAND_SEARCH_LIMIT_PER_GROUP,
  });

  if (!search.ok) {
    return {
      hits: [],
      error: {
        source: 'saker',
        message: search.error ?? 'Saksøk er utilgjengelig',
      },
    };
  }

  const hits = (search.data.hits ?? [])
    .map((row) => mapSakHit(row))
    .filter((row): row is AdminCommandSearchHit => row !== null);

  return { hits, error: null };
}