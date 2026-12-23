import { getServiceSupabase } from '@/lib/supabase';
import { logPostgrestError } from '@/lib/admin/postgrest-error';
import { isValgomatPartyVoteIssueId, normalizeValgomatIssueId } from '@/lib/valgomat/issue-id';

/** Curated sak-ID-er med partivotering — brukes for utlogget valgomat-flyt. */
export const VALGOMAT_PUBLIC_DECK_ISSUE_IDS = [
  '200329',
  '103102',
  '103814',
  '104644',
  '104877',
  '104895',
  '103996',
  '104002',
] as const;

export type ValgomatPublicDeckItem = {
  stortinget_issue_id: string;
  title: string | null;
  summary: string | null;
};

function deckIds(): string[] {
  return VALGOMAT_PUBLIC_DECK_ISSUE_IDS.map((id) => id)
    .map((id) => normalizeValgomatIssueId(id))
    .filter((id): id is string => Boolean(id && isValgomatPartyVoteIssueId(id)));
}

export async function loadValgomatPublicDeck(): Promise<
  { ok: true; items: ValgomatPublicDeckItem[] } | { ok: false; error: string }
> {
  const ids = deckIds();
  if (ids.length === 0) {
    return { ok: false, error: 'Valgomat er ikke tilgjengelig akkurat nå' };
  }

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('stortinget_issues')
    .select('id, title, summary')
    .in('id', ids);

  if (error) {
    logPostgrestError('[valgomat/public-deck] load issues', error);
    return { ok: false, error: 'Kunne ikke laste saker til Valgomat' };
  }

  const byId = new Map<string, { title: string | null; summary: string | null }>();
  for (const row of data ?? []) {
    const id = normalizeValgomatIssueId(String((row as { id: string }).id));
    if (!id) continue;
    byId.set(id, {
      title: typeof (row as { title?: string | null }).title === 'string'
        ? (row as { title: string }).title
        : null,
      summary: typeof (row as { summary?: string | null }).summary === 'string'
        ? (row as { summary: string }).summary
        : null,
    });
  }

  const items: ValgomatPublicDeckItem[] = ids.map((id) => {
    const meta = byId.get(id);
    return {
      stortinget_issue_id: id,
      title: meta?.title ?? null,
      summary: meta?.summary ?? null,
    };
  });

  return { ok: true, items };
}