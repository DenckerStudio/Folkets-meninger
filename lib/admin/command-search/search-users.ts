import { listAdminUsers } from '@/lib/admin/users/service';
import { routes } from '@/lib/routes';
import {
  adminSearchUserTitle,
  maskEmailForAdminSearch,
} from '@/lib/admin/command-search/mask-user';
import {
  ADMIN_COMMAND_SEARCH_LIMIT_PER_GROUP,
  type AdminCommandSearchHit,
  type AdminCommandSearchSourceError,
} from '@/lib/admin/command-search/types';

export async function searchAdminCommandUsers(
  adminUserId: string,
  query: string,
): Promise<{ hits: AdminCommandSearchHit[]; error: AdminCommandSearchSourceError | null }> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return {
      hits: [],
      error: { source: 'brukere', message: 'Brukersøk er ikke konfigurert' },
    };
  }

  try {
    const result = await listAdminUsers(adminUserId, {
      q: query,
      page: 1,
      pageSize: ADMIN_COMMAND_SEARCH_LIMIT_PER_GROUP,
    });

    const hits = result.users.map(
      (user): AdminCommandSearchHit => ({
        id: `bruker:${user.userId}`,
        group: 'bruker',
        title: adminSearchUserTitle(user),
        subtitle: maskEmailForAdminSearch(user.email),
        href: `${routes.adminBrukere}?q=${encodeURIComponent(user.userId)}`,
      }),
    );

    return { hits, error: null };
  } catch {
    return {
      hits: [],
      error: { source: 'brukere', message: 'Kunne ikke søke brukere' },
    };
  }
}