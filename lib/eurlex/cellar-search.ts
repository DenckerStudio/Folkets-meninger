const SPARQL_ENDPOINT = 'https://publications.europa.eu/webapi/rdf/sparql';

export type EurLexHit = {
  title: string;
  url: string;
  date: string | null;
  celex: string | null;
  snippet: string;
};

export async function searchEurLexActs(
  query: string,
  options: { limit?: number; fetchImpl?: typeof fetch } = {},
): Promise<EurLexHit[]> {
  const needle = query.trim().slice(0, 120);
  if (!needle) return [];
  const limit = options.limit ?? 8;
  const fetchImpl = options.fetchImpl ?? fetch;

  const sparql = `
SELECT ?work ?title ?date ?celex WHERE {
  ?work a work:Work ;
        dc:title ?title .
  OPTIONAL { ?work dm:workDate ?date }
  OPTIONAL { ?work id:celex ?celex }
  FILTER(CONTAINS(LCASE(STR(?title)), LCASE("${needle.replace(/"/g, '')}")))
} LIMIT ${limit}`;

  const url = `${SPARQL_ENDPOINT}?format=json&query=${encodeURIComponent(sparql)}`;
  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      headers: { Accept: 'application/sparql-results+json' },
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      results?: { bindings?: Array<Record<string, { value?: string }>> };
    };
    const bindings = json.results?.bindings ?? [];
    return bindings
      .map((row) => {
        const title = row.title?.value?.trim() ?? '';
        const celex = row.celex?.value?.trim() ?? null;
        const work = row.work?.value?.trim() ?? '';
        const date = row.date?.value?.trim() ?? null;
        if (!title) return null;
        const url = celex
          ? `https://eur-lex.europa.eu/legal-content/NO/TXT/?uri=CELEX:${encodeURIComponent(celex)}`
          : work;
        return {
          title,
          url,
          date,
          celex,
          snippet: title.slice(0, 280),
        };
      })
      .filter((row): row is EurLexHit => row !== null);
  } catch {
    return [];
  }
}