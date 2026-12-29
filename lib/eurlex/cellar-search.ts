import { eeaReferenceToCelexCandidates, eurLexCelexUrl } from '@/lib/eurlex/eea-celex';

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

export async function lookupEurLexByCelex(
  celex: string,
  options: { fetchImpl?: typeof fetch } = {},
): Promise<EurLexHit | null> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const normalized = celex.trim().toUpperCase();
  const sparql = `
PREFIX bif: <bif:>
PREFIX cdm: <http://publications.europa.eu/ontology/cdm#>
PREFIX dc: <http://purl.org/dc/elements/1.0#>
SELECT ?title ?celex WHERE {
  ?work cdm:resource_legal_id_celex ?celex .
  FILTER(STR(?celex) = "${normalized}")
  ?exp cdm:expression_belongs_to_work ?work .
  ?exp dc:title ?title .
} LIMIT 1`;

  const result = await runSparql(sparql, fetchImpl);
  if (!result.ok || result.bindings.length === 0) {
    const head = await fetchImpl(eurLexCelexUrl(normalized), {
      method: 'HEAD',
      redirect: 'follow',
    });
    if (head.status === 200 || head.status === 202) {
      return {
        title: `CELEX ${normalized}`,
        url: eurLexCelexUrl(normalized),
        date: null,
        celex: normalized,
        snippet: `CELEX ${normalized}`,
      };
    }
    return null;
  }
  const row = result.bindings[0];
  const title = row?.title?.value?.trim() ?? `CELEX ${normalized}`;
  return {
    title,
    url: eurLexCelexUrl(normalized),
    date: null,
    celex: normalized,
    snippet: title.slice(0, 280),
  };
}

export async function searchEurLexByFullText(
  queryEn: string,
  options: { limit?: number; fetchImpl?: typeof fetch } = {},
): Promise<EurLexSearchResult> {
  const needle = queryEn.trim().slice(0, 120);
  if (!needle) return { hits: [], error: null };
  const limit = options.limit ?? 8;
  const fetchImpl = options.fetchImpl ?? fetch;
  const escaped = needle.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

  const sparql = `
PREFIX bif: <bif:>
PREFIX cdm: <http://publications.europa.eu/ontology/cdm#>
PREFIX dc: <http://purl.org/dc/elements/1.0#>
SELECT ?title ?celex WHERE {
  ?work a cdm:resource_legal .
  ?work cdm:resource_legal_id_celex ?celex .
  ?exp cdm:expression_belongs_to_work ?work .
  ?exp dc:title ?title .
  ?title bif:contains "${escaped}"@en .
} LIMIT ${limit}`;

  let result = await runSparql(sparql, fetchImpl);
  if (result.ok && result.bindings.length === 0) {
    const fallback = `
PREFIX cdm: <http://publications.europa.eu/ontology/cdm#>
PREFIX dc: <http://purl.org/dc/elements/1.0#>
SELECT ?title ?celex WHERE {
  ?work a cdm:resource_legal .
  ?work cdm:resource_legal_id_celex ?celex .
  ?exp cdm:expression_belongs_to_work ?work .
  ?exp dc:title ?title .
  FILTER(CONTAINS(LCASE(STR(?title)), LCASE("${escaped.toLowerCase()}")))
} LIMIT ${limit}`;
    result = await runSparql(fallback, fetchImpl);
  }
  if (!result.ok) {
    return { hits: [], error: result.error ?? 'EUR-Lex søk feilet' };
  }
  const hits: EurLexHit[] = [];
  for (const row of result.bindings) {
    const title = row.title?.value?.trim() ?? '';
    const celex = row.celex?.value?.trim() ?? null;
    if (!title && !celex) continue;
    const celexVal = celex ?? '';
    const url = celex ? eurLexCelexUrl(celex) : '';
    if (!url) continue;
    hits.push({
      title: title || `CELEX ${celexVal}`,
      url,
      date: null,
      celex,
      snippet: title.slice(0, 280),
    });
  }
  return { hits, error: hits.length === 0 ? 'EUR-Lex fulltekstsøk ga ingen treff' : null };
}

export async function searchEurLexForEosReferences(
  eosReferences: string[],
  englishFallbackQuery: string,
  options: { fetchImpl?: typeof fetch } = {},
): Promise<EurLexSearchResult> {
  const hits: EurLexHit[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();

  for (const ref of eosReferences) {
    for (const celex of eeaReferenceToCelexCandidates(ref)) {
      if (seen.has(celex)) continue;
      seen.add(celex);
      const hit = await lookupEurLexByCelex(celex, options);
      if (hit) hits.push(hit);
    }
  }

  if (hits.length < 3 && englishFallbackQuery.trim()) {
    const fallback = await searchEurLexByFullText(englishFallbackQuery, {
      limit: 8,
      fetchImpl: options.fetchImpl,
    });
    if (fallback.error) errors.push(fallback.error);
    for (const hit of fallback.hits) {
      const key = hit.celex ?? hit.url;
      if (seen.has(key)) continue;
      seen.add(key);
      hits.push(hit);
    }
  }

  return {
    hits: hits.slice(0, 12),
    error: errors.length > 0 ? errors.join(' · ') : null,
  };
}

/** @deprecated Bruk searchEurLexForEosReferences eller searchEurLexByFullText. */
export async function searchEurLexActs(
  query: string,
  options: { limit?: number; fetchImpl?: typeof fetch } = {},
): Promise<EurLexHit[]> {
  const res = await searchEurLexByFullText(query, options);
  return res.hits;
}