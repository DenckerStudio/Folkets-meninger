import { adminCommandSearchE2eFixture } from '@/lib/admin/command-search/e2e-fixtures';
import { isAdminCommandSearchE2eMode } from '@/lib/admin/command-search/e2e-mode';
import { normalizeAdminCommandSearchQuery } from '@/lib/admin/command-search/normalize-query';
import { searchAdminCommandBegreper } from '@/lib/admin/command-search/search-begreper';
import { searchAdminCommandDrafts } from '@/lib/admin/command-search/search-drafts';
import { searchAdminCommandHindsight } from '@/lib/admin/command-search/search-hindsight';
import { searchAdminCommandSaker } from '@/lib/admin/command-search/search-saker';
import {
  searchAdminCommandPages,
  searchAdminCommandQuickActions,
} from '@/lib/admin/command-search/search-static';
import { searchAdminCommandUsers } from '@/lib/admin/command-search/search-users';
import type {
  AdminCommandSearchHit,
  AdminCommandSearchResponse,
  AdminCommandSearchSourceError,
} from '@/lib/admin/command-search/types';

const GROUP_ORDER: AdminCommandSearchHit['group'][] = [
  'handling',
  'side',
  'sak',
  'utkast',
  'bruker',
  'begrep',
  'minne',
];

function sortHits(hits: AdminCommandSearchHit[]): AdminCommandSearchHit[] {
  return [...hits].sort((a, b) => {
    const ga = GROUP_ORDER.indexOf(a.group);
    const gb = GROUP_ORDER.indexOf(b.group);
    if (ga !== gb) return ga - gb;
    return a.title.localeCompare(b.title, 'nb');
  });
}

export async function runAdminCommandSearch(
  rawQuery: string,
  adminUserId: string,
): Promise<AdminCommandSearchResponse> {
  const { query, shouldSearch } = normalizeAdminCommandSearchQuery(rawQuery);

  if (!shouldSearch) {
    return { query, hits: [], errors: [] };
  }

  if (isAdminCommandSearchE2eMode()) {
    return adminCommandSearchE2eFixture(query);
  }

  const staticPages = searchAdminCommandPages(query);
  const staticActions = searchAdminCommandQuickActions(query);

  const [saker, utkast, brukere, begreper, hindsight] = await Promise.all([
    searchAdminCommandSaker(query),
    searchAdminCommandDrafts(query),
    searchAdminCommandUsers(adminUserId, query),
    searchAdminCommandBegreper(query),
    searchAdminCommandHindsight(query),
  ]);

  const errors: AdminCommandSearchSourceError[] = [];
  for (const block of [saker, utkast, brukere, begreper, hindsight]) {
    if (block.error) errors.push(block.error);
  }

  const hits = sortHits([
    ...staticActions,
    ...staticPages,
    ...saker.hits,
    ...utkast.hits,
    ...brukere.hits,
    ...begreper.hits,
    ...hindsight.hits,
  ]);

  return { query, hits, errors };
}