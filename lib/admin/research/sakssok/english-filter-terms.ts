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