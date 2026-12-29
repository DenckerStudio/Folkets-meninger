import { eeaReferenceToCelexCandidates, eurLexCelexUrl } from '@/lib/eurlex/eea-celex';
import { haystackContainsVariant } from '@/lib/admin/research/sakssok/norwegian-query';

const SPARQL_ENDPOINT = 'https://publications.europa.eu/webapi/rdf/sparql';

export type EurLexHit = {
  title: string;
  url: string;
  date: string | null;
  celex: string | null;
  snippet: string;
};

export type EurLexSearchResult = {
  hits: EurLexHit[];
  error: string | null;
};

export type EosRefWithContext = {
  celex: string;
  contextHay: string;
  refLabel: string;
};

const DEFAULT_TIME_BUDGET_MS = 28_000;
const MAX_CELEX_LOOKUPS = 64;
const CELEX_BATCH_SIZE = 32;

async function runSparql(
  sparql: string,
  fetchImpl: typeof fetch,
): Promise<{ ok: boolean; bindings: Array<Record<string, { value?: string }>>; error?: string }> {
  const url = `${SPARQL_ENDPOINT}?format=json&query=${encodeURIComponent(sparql)}`;
  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      headers: { Accept: 'application/sparql-results+json' },
      cache: 'no-store',
    });
    const text = await res.text();
    if (!res.ok) {
      return {
        ok: false,
        bindings: [],
        error: `EUR-Lex SPARQL HTTP ${res.status}: ${text.slice(0, 200)}`,
      };
    }
    const json = JSON.parse(text) as {
      results?: { bindings?: Array<Record<string, { value?: string }>> };
    };
    return { ok: true, bindings: json.results?.bindings ?? [] };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'EUR-Lex SPARQL feilet';
    return { ok: false, bindings: [], error: message };
  }
}

function scoreContext(contextHay: string, terms: string[]): number {
  let score = 0;
  for (const term of terms) {
    if (term.length < 4) continue;
    if (haystackContainsVariant(contextHay, term)) score += 2;
  }
  return score;
}

export function collectEosRefsWithContext(
  paragraphs: Array<{ excerpt: string; eos_references: string[] }>,
): EosRefWithContext[] {
  const byCelex = new Map<string, EosRefWithContext>();
  for (const row of paragraphs) {
    const excerpt = row.excerpt ?? '';
    for (const ref of row.eos_references) {
      for (const celex of eeaReferenceToCelexCandidates(ref)) {
        const idx = excerpt.toLowerCase().indexOf(ref.toLowerCase());
        const start = Math.max(0, idx - 120);
        const end = idx >= 0 ? Math.min(excerpt.length, idx + ref.length + 160) : Math.min(excerpt.length, 200);
        const contextHay = (idx >= 0 ? excerpt.slice(start, end) : excerpt.slice(0, 200)).trim();
        const prev = byCelex.get(celex);
        if (!prev || contextHay.length > prev.contextHay.length) {
          byCelex.set(celex, { celex, contextHay, refLabel: ref });
        }
      }
    }
  }
  return [...byCelex.values()];
}

async function lookupEurLexByCelexBatch(
  celexList: string[],
  fetchImpl: typeof fetch,
): Promise<Map<string, EurLexHit>> {
  const map = new Map<string, EurLexHit>();
  if (celexList.length === 0) return map;

  for (let offset = 0; offset < celexList.length; offset += CELEX_BATCH_SIZE) {
    const chunk = celexList.slice(offset, offset + CELEX_BATCH_SIZE);
    const values = chunk
      .map((c) => `"${c.replace(/"/g, '\\"')}"^^<http://www.w3.org/2001/XMLSchema#string>`)
      .join(' ');
    const sparql = `
PREFIX cdm: <http://publications.europa.eu/ontology/cdm#>
SELECT ?celex ?title WHERE {
  VALUES ?celex { ${values} }
  ?work cdm:resource_legal_id_celex ?celex .
  ?exp cdm:expression_belongs_to_work ?work .
  ?exp cdm:expression_title ?title .
  FILTER(lang(?title) = "en")
}`;
    const result = await runSparql(sparql, fetchImpl);
    if (!result.ok) continue;
    for (const row of result.bindings) {
      const celex = row.celex?.value?.trim().toUpperCase() ?? '';
      const title = row.title?.value?.trim() ?? '';
      if (!celex || !title) continue;
      map.set(celex, {
        title,
        url: eurLexCelexUrl(celex),
        date: null,
        celex,
        snippet: title.slice(0, 280),
      });
    }
  }
  return map;
}

export async function searchEurLexByFullText(
  queryEn: string,
  options: { limit?: number; fetchImpl?: typeof fetch } = {},
): Promise<EurLexSearchResult> {
  const needle = queryEn.trim().slice(0, 80);
  if (!needle) return { hits: [], error: null };
  const limit = options.limit ?? 8;
  const fetchImpl = options.fetchImpl ?? fetch;
  const words = needle.split(/\s+/).filter(Boolean).slice(0, 2);
  if (words.length === 0) return { hits: [], error: null };
  const bifInner =
    words.length >= 2
      ? words.map((w) => `'${w.replace(/'/g, "\\'")}'`).join(' and ')
      : `'${words[0]!.replace(/'/g, "\\'")}'`;

  const sparql = `
PREFIX cdm: <http://publications.europa.eu/ontology/cdm#>
PREFIX bif: <bif:>
SELECT DISTINCT ?celex ?title WHERE {
  ?exp cdm:expression_title ?title .
  ?title bif:contains "${bifInner}" .
  FILTER(lang(?title) = "en")
  ?exp cdm:expression_belongs_to_work ?work .
  ?work a cdm:resource_legal .
  ?work cdm:resource_legal_id_celex ?celex .
} LIMIT ${limit}`;

  const result = await runSparql(sparql, fetchImpl);
  if (!result.ok) {
    return { hits: [], error: result.error ?? 'EUR-Lex søk feilet' };
  }
  const hits: EurLexHit[] = [];
  for (const row of result.bindings) {
    const title = row.title?.value?.trim() ?? '';
    const celex = row.celex?.value?.trim() ?? null;
    if (!title || !celex) continue;
    hits.push({
      title,
      url: eurLexCelexUrl(celex),
      date: null,
      celex,
      snippet: title.slice(0, 280),
    });
  }
  return { hits, error: hits.length === 0 ? 'EUR-Lex fulltekstsøk ga ingen treff' : null };
}

function rankCelexHits(
  hits: Array<EurLexHit & { rankScore?: number }>,
  englishTerms: string[],
): EurLexHit[] {
  const en = englishTerms.map((t) => t.toLowerCase()).filter((t) => t.length >= 3);
  const scored = hits.map((hit) => {
    const hay = `${hit.title} ${hit.snippet} ${hit.celex ?? ''}`.toLowerCase();
    let score = hit.rankScore ?? 0;
    for (const term of en) {
      if (hay.includes(term)) score += 3;
    }
    return { hit, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => {
    const { rankScore: _r, ...rest } = s.hit;
    return rest;
  });
}

export async function searchEurLexForEosReferences(
  refs: EosRefWithContext[],
  englishFallbackQuery: string,
  options: {
    fetchImpl?: typeof fetch;
    norwegianRankTerms?: string[];
    englishRankTerms?: string[];
    timeBudgetMs?: number;
    maxCelex?: number;
  } = {},
): Promise<EurLexSearchResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const started = Date.now();
  const budget = options.timeBudgetMs ?? DEFAULT_TIME_BUDGET_MS;
  const maxCelex = options.maxCelex ?? MAX_CELEX_LOOKUPS;
  const noTerms = options.norwegianRankTerms ?? [];
  const enTerms = options.englishRankTerms ?? [];

  const rankedRefs = refs
    .map((ref) => ({
      ...ref,
      score: scoreContext(ref.contextHay, noTerms),
    }))
    .sort((a, b) => b.score - a.score);

  const celexOrder = rankedRefs.map((r) => r.celex).slice(0, maxCelex);
  const contextByCelex = new Map(rankedRefs.map((r) => [r.celex, r]));

  const lookupList: string[] = [];
  for (const celex of celexOrder) {
    if (Date.now() - started > budget) break;
    lookupList.push(celex);
  }

  const lookupMap = await lookupEurLexByCelexBatch(lookupList, fetchImpl);

  const hits: Array<EurLexHit & { rankScore?: number }> = [];
  for (const celex of lookupList) {
    const hit = lookupMap.get(celex);
    if (!hit) continue;
    const ctx = contextByCelex.get(celex);
    hits.push({ ...hit, rankScore: ctx?.score ?? 0 });
  }

  const errors: string[] = [];
  let fallbackHits: EurLexHit[] = [];
  let ranked = rankCelexHits(hits, enTerms);

  if (ranked.length < 3 && englishFallbackQuery.trim() && Date.now() - started < budget) {
    const fallback = await searchEurLexByFullText(englishFallbackQuery, {
      limit: 8,
      fetchImpl,
    });
    if (fallback.error) errors.push(fallback.error);
    fallbackHits = fallback.hits;
    const seen = new Set(ranked.map((h) => h.celex ?? h.url));
    for (const hit of fallbackHits) {
      const key = hit.celex ?? hit.url;
      if (seen.has(key)) continue;
      seen.add(key);
      ranked.push(hit);
    }
    ranked = rankCelexHits(ranked, enTerms);
  }

  const finalHits = ranked.slice(0, 12);
  const onlyFallbackFailed = ranked.length > 0 && errors.length > 0 && fallbackHits.length === 0;

  return {
    hits: finalHits,
    error:
      onlyFallbackFailed
        ? errors.join(' · ')
        : errors.length > 0 && finalHits.length === 0
          ? errors.join(' · ')
          : null,
  };
}

/** @deprecated Bruk searchEurLexForEosReferences eller searchEurLexByFullText. */
export async function lookupEurLexByCelex(
  celex: string,
  options: { fetchImpl?: typeof fetch } = {},
): Promise<EurLexHit | null> {
  const map = await lookupEurLexByCelexBatch([celex.trim().toUpperCase()], options.fetchImpl ?? fetch);
  return map.get(celex.trim().toUpperCase()) ?? null;
}