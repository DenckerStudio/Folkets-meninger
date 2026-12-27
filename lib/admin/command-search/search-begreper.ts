import { listGlossaryTermsForAdmin } from '@/lib/admin/glossary/service';
import { routes } from '@/lib/routes';
import {
  ADMIN_COMMAND_SEARCH_LIMIT_PER_GROUP,
  type AdminCommandSearchHit,
  type AdminCommandSearchSourceError,
} from '@/lib/admin/command-search/types';

export async function searchAdminCommandBegreper(
  query: string,
): Promise<{ hits: AdminCommandSearchHit[]; error: AdminCommandSearchSourceError | null }> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return {
      hits: [],
      error: { source: 'begreper', message: 'Begrepssøk er ikke konfigurert' },
    };
  }

  try {
    const items = await listGlossaryTermsForAdmin({ q: query, category: 'all', active: 'all' });
    const hits = items.slice(0, ADMIN_COMMAND_SEARCH_LIMIT_PER_GROUP).map(
      (term): AdminCommandSearchHit => ({
        id: `begrep:${term.id}`,
        group: 'begrep',
        title: term.term,
        subtitle: term.short_definition?.slice(0, 100) ?? term.slug,
        href: `${routes.adminGlossary}?q=${encodeURIComponent(term.term)}`,
      }),
    );
    return { hits, error: null };
  } catch {
    return {
      hits: [],
      error: { source: 'begreper', message: 'Kunne ikke søke begreper' },
    };
  }
}