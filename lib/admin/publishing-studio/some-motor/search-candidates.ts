import 'server-only';

import { buildCorpusMapForIssueIds } from '@/lib/admin/publishing-studio/some-motor/issue-corpus';
import type { SomeMotorCandidate } from '@/lib/admin/publishing-studio/some-motor/types';
import { PUBLIC_APP_URL, routes } from '@/lib/routes';
import {
  listMatchedSearchEntitiesSince,
  type MatchedSearchEntityRow,
} from '@/lib/search/search-query-log.server';
import { getServiceSupabase } from '@/lib/supabase';
import { getRepresentanter } from '@/lib/stortinget';

function formatNbDateRange(startIsoDate: string, endIsoDate: string): string {
  return `${startIsoDate}–${endIsoDate}`;
}

async function politicianNameByStortingetId(repId: string): Promise<string | null> {
  const reps = await getRepresentanter().catch(() => []);
  const rep = reps.find((r) => r.id === repId);
  if (!rep) return null;
  return `${rep.fornavn} ${rep.etternavn}`.trim() || null;
}

async function resolvePoliticianIdFromMediaAppearance(
  appearanceId: string,
): Promise<{ politicianId: string; displayName: string | null } | null> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return null;
  const service = getServiceSupabase();
  const { data } = await service
    .from('politician_media_appearances')
    .select('politician_id')
    .eq('id', appearanceId)
    .maybeSingle();
  const politicianId =
    typeof data?.politician_id === 'string' ? data.politician_id.trim() : '';
  if (!politicianId) return null;
  const displayName = await politicianNameByStortingetId(politicianId);
  return { politicianId, displayName };
}

export async function buildSomeMotorSearchCandidates(
  searchSinceIso: string,
  period: { start: string; end: string },
): Promise<SomeMotorCandidate[]> {
  const rows = await listMatchedSearchEntitiesSince(searchSinceIso, { minCount: 3, limit: 8 });
  if (!rows.length) return [];

  const issueIds = rows.filter((r) => r.matchedKind === 'sak').map((r) => r.matchedEntityHint);
  const issueCorpus = await buildCorpusMapForIssueIds(issueIds);

  const out: SomeMotorCandidate[] = [];
  for (const row of rows.slice(0, 3)) {
    const built = await rowToCandidate(row, issueCorpus, period);
    if (built) out.push(built);
  }
  return out;
}

async function rowToCandidate(
  row: MatchedSearchEntityRow,
  issueCorpus: Map<
    string,
    { corpus: string; suggestedLead: string; title: string; sakMilestone: string }
  >,
  period: { start: string; end: string },
): Promise<SomeMotorCandidate | null> {
  const periodLabel = formatNbDateRange(period.start, period.end);

  if (row.matchedKind === 'sak') {
    const issueId = row.matchedEntityHint;
    const enriched = issueCorpus.get(issueId);
    const title = enriched?.title;
    if (!title) return null;
    const url = `${PUBLIC_APP_URL}${routes.sak(issueId)}`;
    const corpus = enriched
      ? `${enriched.corpus}\nAntall anonyme søk ${periodLabel}: ${row.count}`
      : [title, issueId, `Antall søk ${periodLabel}: ${row.count}`].join('\n');
    const suggestedBody =
      enriched?.suggestedLead ||
      `${title} — flere søker på Folkets Meninger (${row.count} søk ${periodLabel}).`;
    const sakMilestone = enriched?.sakMilestone ?? 'interest';
    return {
      fingerprint: `sak:${issueId}:${sakMilestone}`,
      autoSourceKind: 'search',
      relatedKind: 'sak',
      relatedId: issueId,
      relatedTitle: title,
      canonicalUrl: url,
      sourceCorpus: corpus,
      suggestedBody,
      factReceipt: {
        sources: [{ label: 'Anonyme søk (search_query_logs)', url }],
        verifiedNumbers: [
          {
            label: `Antall søk (${periodLabel})`,
            value: String(row.count),
            source: 'search_query_logs',
          },
        ],
        sakMilestone,
      },
      issueId,
      sakMilestone,
    };
  }

  if (row.matchedKind === 'politiker_media') {
    const resolved = await resolvePoliticianIdFromMediaAppearance(row.matchedEntityHint);
    if (!resolved?.displayName) return null;
    const { politicianId, displayName } = resolved;
    const url = `${PUBLIC_APP_URL}${routes.politiker(politicianId)}`;
    const corpus = [
      displayName,
      politicianId,
      `Antall søk ${periodLabel}: ${row.count}`,
    ].join('\n');
    return {
      fingerprint: `search:politiker:${politicianId}`,
      autoSourceKind: 'search',
      relatedKind: 'search',
      relatedId: politicianId,
      relatedTitle: displayName,
      canonicalUrl: url,
      sourceCorpus: corpus,
      suggestedBody: `Flere søker etter ${displayName} på Folkets Meninger (${row.count} søk ${periodLabel}).`,
      factReceipt: {
        sources: [{ label: 'Anonyme søk (search_query_logs)', url }],
        verifiedNumbers: [
          {
            label: `Antall søk (${periodLabel})`,
            value: String(row.count),
            source: 'search_query_logs',
          },
        ],
      },
      issueId: null,
    };
  }

  return null;
}