import {
  ADMIN_COMMAND_SEARCH_MAX_CHARS,
  ADMIN_COMMAND_SEARCH_MIN_CHARS,
} from '@/lib/admin/command-search/types';

export function normalizeAdminCommandSearchQuery(raw: string | null | undefined): {
  query: string;
  shouldSearch: boolean;
} {
  const query = (raw ?? '').trim().slice(0, ADMIN_COMMAND_SEARCH_MAX_CHARS);
  return {
    query,
    shouldSearch: query.length >= ADMIN_COMMAND_SEARCH_MIN_CHARS,
  };
}