import { meilisearchSearch, type MeilisearchRequestResult } from '@/lib/meilisearch/client';
import { meilisearchIndexUid } from '@/lib/meilisearch/config';
import { meiliHitToPublicHit } from '@/lib/meilisearch/map-documents';
import { parseMeiliDocumentId } from '@/lib/meilisearch/types';
import { meaningfulQueryTerms } from '@/lib/admin/research/sakssok/query-terms';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';
import { getServiceSupabase } from '@/lib/supabase';
import { stortingetSkriftligSporsmalPublicUrl } from '@/lib/stortinget-sporsmal/public-url';

function sporsmalQueries(problemStatement: string, subQuery: string): string[] {
  const core = meaningfulQueryTerms(problemStatement).filter((t) => t.length >= 4);
  const seeds = [problemStatement.trim(), subQuery.trim(), ...core];
  const extras = core.flatMap((t) => [
    `${t} skriftlig spørsmål`,
    `dokument 15 ${t}`,
    `dokument nr 15 ${t}`,
  ]);
  return [...new Set([...seeds, 'skriftlig spørsmål', 'dokument 15', ...extras])].filter(
    (s) => s.length >= 3,
  );
}

function rowToHit(row: {
  id: number;
  title: string;
  question_text: string;
  answer_text: string | null;
  datert_dato: string | null;
}): SakssokSourceHit {
  const snippet = [row.question_text, row.answer_text ?? ''].join('\n').trim().slice(0, 400);
  return {
    id: `sporsmal:${row.id}`,
    title: row.title.trim(),
    url: stortingetSkriftligSporsmalPublicUrl(row.id),
    domain: 'stortinget.no',
    snippet,
    publishedAt: row.datert_dato?.slice(0, 10) ?? null,
    sourceType: 'stortinget',
    outlet: 'Skriftlig spørsmål',
  };
}

async function searchSporsmalInMeili(query: string, limit: number): Promise<SakssokSourceHit[]> {
  const indexUid = meilisearchIndexUid();
  const search: MeilisearchRequestResult<{ hits?: Record<string, unknown>[] }> =
    await meilisearchSearch(indexUid, {
      q: query,
      limit: limit * 2,
      filter: 'kind = sporsmal',
    });
  if (!search.ok) return [];
  const hits: SakssokSourceHit[] = [];
  for (const raw of search.data.hits ?? []) {
    const mapped = meiliHitToPublicHit(raw);
    if (!mapped || mapped.kind !== 'sporsmal') continue;
    const parsed = parseMeiliDocumentId(mapped.id);
    if (!parsed || parsed.kind !== 'sporsmal') continue;
    const id = Number(parsed.entityId);
    if (!Number.isFinite(id)) continue;
    hits.push({
      id: `meili-sporsmal:${id}`,
      title: mapped.title,
      url: stortingetSkriftligSporsmalPublicUrl(id),
      domain: 'stortinget.no',
      snippet: mapped.excerpt.slice(0, 400) || mapped.title,
      publishedAt: null,
      sourceType: 'stortinget',
      outlet: 'Skriftlig spørsmål',
    });
    if (hits.length >= limit) break;
  }
  return hits;
}

async function searchSporsmalInDatabase(query: string, limit: number): Promise<SakssokSourceHit[]> {
  const terms = meaningfulQueryTerms(query).filter((t) => t.length >= 3).slice(0, 5);
  if (terms.length === 0) return [];
  const supabase = getServiceSupabase();
  const pattern = terms.map((t) => t.replace(/[%_]/g, '')).join('%');
  const { data, error } = await supabase
    .from('stortinget_sporsmal')
    .select('id, title, question_text, answer_text, datert_dato')
    .eq('sporsmal_type', 'skriftlig')
    .or(
      [
        `title.ilike.%${pattern}%`,
        `question_text.ilike.%${pattern}%`,
        `answer_text.ilike.%${pattern}%`,
      ].join(','),
    )
    .order('datert_dato', { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return data.map((row) => rowToHit(row as Parameters<typeof rowToHit>[0]));
}

export async function searchStortingetSporsmalHits(
  problemStatement: string,
  subQuery: string,
  options: { limit?: number } = {},
): Promise<SakssokSourceHit[]> {
  const limit = options.limit ?? 6;
  const seen = new Set<string>();
  const out: SakssokSourceHit[] = [];
  const queries = sporsmalQueries(problemStatement, subQuery);

  for (const q of queries) {
    if (out.length >= limit) break;
    for (const hit of await searchSporsmalInMeili(q, limit)) {
      const key = hit.url.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(hit);
      if (out.length >= limit) return out;
    }
  }

  if (out.length < limit) {
    const dbHits = await searchSporsmalInDatabase(
      `${problemStatement} ${subQuery}`.trim(),
      limit - out.length,
    );
    for (const hit of dbHits) {
      const key = hit.url.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(hit);
    }
  }

  return out.slice(0, limit);
}