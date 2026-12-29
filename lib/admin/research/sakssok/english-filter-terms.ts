/** Ord og bigram fra engelsk EUR-Lex-spørring til dossier-filter (uten hardkodede emnelister). */
export function englishTermsFromSearchQuery(query: string): string[] {
  const q = query.trim().toLowerCase().replace(/-/g, ' ');
  if (q.length < 3) return [];
  const words = q.split(/\s+/).filter((w) => w.length >= 3);
  const terms: string[] = [...words];
  for (let i = 0; i < words.length - 1; i++) {
    terms.push(`${words[i]} ${words[i + 1]}`);
  }
  return [...new Set(terms)];
}

export function mergeEnglishTermsForDossierFilter(
  hintTerms: string[],
  eurLexQueries: string[],
): string[] {
  const out = new Set<string>();
  for (const t of hintTerms) {
    const x = t.trim().toLowerCase();
    if (x.length >= 3) out.add(x);
  }
  for (const q of eurLexQueries) {
    for (const term of englishTermsFromSearchQuery(q)) {
      out.add(term);
    }
  }
  return [...out];
}

/** Fulltekstspørringer/hint-setninger for EUR-Lex-filter (krever distinkte ord sammen). */
export function englishQueriesForDossierFilter(
  hintTerms: string[],
  eurLexQueries: string[],
): string[] {
  const out: string[] = [];
  for (const q of eurLexQueries) {
    const t = q.trim();
    if (t.length >= 5) out.push(t);
  }
  for (const t of hintTerms) {
    const x = t.trim();
    if (x.includes(' ') && x.length >= 8) out.push(x);
  }
  return [...new Set(out)];
}