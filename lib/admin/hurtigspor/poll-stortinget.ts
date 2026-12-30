import { stortingetRowToSourceDocument } from '@/lib/admin/hurtigspor/parsers/stortinget-feed';
import type { HurtigsporSourceDocument } from '@/lib/admin/hurtigspor/types';
import { getServiceSupabase } from '@/lib/supabase';

const STORTINGET_SAK_URL = 'https://data.stortinget.no/eksport/sak';

/**
 * Bruker synkronisert Stortinget-snapshot i DB kun til å finne nye hendelser.
 * Teksten i source_document kommer fra API-feltene (tittel/sammendrag/innstilling), ikke fra fm-web.
 */
export async function pollStortingetSyncSnapshots(
  detectedAtIso: string,
  sinceIso: string | null,
): Promise<HurtigsporSourceDocument[]> {
  const service = getServiceSupabase();
  let query = service
    .from('stortinget_issues')
    .select('id, title, summary, detail_json, last_synced_at')
    .eq('ferdigbehandlet', true)
    .order('last_synced_at', { ascending: false })
    .limit(30);

  if (sinceIso) {
    query = query.gte('last_synced_at', sinceIso);
  }

  const { data, error } = await query;
  if (error || !data) return [];

  const out: HurtigsporSourceDocument[] = [];
  for (const row of data) {
    const id = String(row.id);
    const detail = row.detail_json as Record<string, unknown> | null;
    const innstilling =
      typeof detail?.innstillingstekst === 'string' ? detail.innstillingstekst : '';
    const bodyText = [row.title, row.summary, innstilling].filter(Boolean).join('\n\n');
    const doc = stortingetRowToSourceDocument(
      {
        sakId: id,
        title: String(row.title ?? ''),
        resultText: extractVoteResultLine(bodyText),
        decidedAtIso:
          typeof row.last_synced_at === 'string' ? row.last_synced_at : detectedAtIso,
        sourceUrl: `${STORTINGET_SAK_URL}?sakid=${encodeURIComponent(id)}`,
        bodyText,
      },
      detectedAtIso,
    );
    if (doc) out.push(doc);
  }
  return out;
}

function extractVoteResultLine(text: string): string {
  const match = text.match(/[^\n]*(?:vedtatt|forkastet)[^\n]*/i);
  return match?.[0]?.trim() ?? '';
}