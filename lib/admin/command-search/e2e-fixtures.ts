import type { AdminCommandSearchResponse } from '@/lib/admin/command-search/types';

const E2E_ISSUE_ID = 'e2e-sak-12345';
const E2E_DRAFT_KEY = 'blogginnlegg:e2e-draft-99';
const E2E_MEMORY_ID = 'e2e-hindsight-memory-1';
const E2E_MENU_PATH = '/e2e/admin-command-menu';

export function adminCommandSearchE2eFixture(query: string): AdminCommandSearchResponse {
  const q = query.toLocaleLowerCase('nb-NO');
  const hits: AdminCommandSearchResponse['hits'] = [];

  if (q.includes('e2e') || q.includes('sak') || q.includes('lov')) {
    hits.push({
      id: `sak:${E2E_ISSUE_ID}`,
      group: 'sak',
      title: 'E2E — Lov om prøve saker',
      subtitle: `Sak ${E2E_ISSUE_ID}`,
      href: `${E2E_MENU_PATH}?navigasjon=sak&id=${encodeURIComponent(E2E_ISSUE_ID)}`,
    });
  }

  if (q.includes('e2e') || q.includes('utkast') || q.includes('blogg')) {
    hits.push({
      id: `utkast:${E2E_DRAFT_KEY}`,
      group: 'utkast',
      title: 'E2E bloggutkast til godkjenning',
      subtitle: 'Blogginnlegg',
      href: `${E2E_MENU_PATH}?navigasjon=utkast&id=${encodeURIComponent(E2E_DRAFT_KEY)}`,
    });
  }

  if (q.includes('e2e') || q.includes('minne') || q.includes('hindsight')) {
    hits.push({
      id: `minne:${E2E_MEMORY_ID}`,
      group: 'minne',
      title: 'E2E: avtale om manuell publisering',
      subtitle: 'Hindsight-minne',
      href: `${E2E_MENU_PATH}?navigasjon=minne&id=${encodeURIComponent(E2E_MEMORY_ID)}`,
    });
  }

  return { query, hits, errors: [] };
}

export const ADMIN_COMMAND_E2E_IDS = {
  sak: E2E_ISSUE_ID,
  draft: E2E_DRAFT_KEY,
  memory: E2E_MEMORY_ID,
} as const;