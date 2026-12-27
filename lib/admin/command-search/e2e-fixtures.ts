import { adminCommandHindsightMemoryHref } from '@/lib/admin/command-search/hindsight-href';
import { adminQuickActionHref } from '@/lib/admin/command-search/quick-actions';
import type { AdminCommandSearchResponse } from '@/lib/admin/command-search/types';
import { routes } from '@/lib/routes';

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
      href: adminCommandHindsightMemoryHref({
        memoryId: E2E_MEMORY_ID,
        text: 'E2E: avtale om manuell publisering',
        documentId: 'e2e-doc',
      }),
    });
  }

  return { query, hits, errors: [] };
}

export const ADMIN_COMMAND_E2E_IDS = {
  sak: E2E_ISSUE_ID,
  draft: E2E_DRAFT_KEY,
  memory: E2E_MEMORY_ID,
} as const;

/** Kanoniske admin-ruter som produksjons-treff bruker (for enhetstester og data-command-href). */
export function adminCommandSearchE2eCanonicalHrefs() {
  return {
    sak: routes.adminSakPoll(E2E_ISSUE_ID),
    minne: adminCommandHindsightMemoryHref({
      memoryId: E2E_MEMORY_ID,
      text: 'E2E: avtale om manuell publisering',
      documentId: 'e2e-doc',
    }),
    shlink: adminQuickActionHref('shlink-open') ?? '',
    bruker: `${routes.adminBrukere}?q=${encodeURIComponent('e2e-user-uuid')}`,
  };
}