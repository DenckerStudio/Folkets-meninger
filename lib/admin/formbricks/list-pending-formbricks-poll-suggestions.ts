import { e2eListPendingPollSuggestions } from '@/lib/admin/formbricks/e2e-poll-suggestion-store';
import { isFormbricksE2eMode } from '@/lib/admin/formbricks/e2e-mode';
import type { FormbricksPollSuggestionRow } from '@/lib/admin/formbricks/poll-suggestion-types';

/** Safe for unit tests and server routes (no `server-only` static import). */
export async function listPendingFormbricksPollSuggestions(
  limit = 40,
): Promise<FormbricksPollSuggestionRow[]> {
  if (isFormbricksE2eMode()) {
    return e2eListPendingPollSuggestions().slice(0, limit);
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return [];
  }

  const { listPendingFormbricksPollSuggestionsDb } = await import(
    '@/lib/admin/formbricks/poll-suggestions.server'
  );
  return listPendingFormbricksPollSuggestionsDb(limit);
}