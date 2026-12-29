const STOPWORDS = new Set([
  'og',
  'i',
  'på',
  'av',
  'for',
  'med',
  'om',
  'en',
  'et',
  'ei',
  'det',
  'den',
  'de',
  'som',
  'er',
  'å',
  'til',
  'fra',
  'ved',
  'eller',
  'ikke',
  'kan',
  'skal',
  'har',
  'var',
  'være',
  'blir',
  'regjeringen',
  'departement',
  'lov',
  'forskrift',
  'direktiv',
  'forordning',
  'argumenter',
  'kritikk',
  'støtte',
  'eu',
  'eøs',
]);

export function meaningfulQueryTerms(query: string): string[] {
  return query
    .toLowerCase()
    .normalize('NFKC')
    .split(/[^a-zæøå0-9]+/i)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
}

export function textRelevanceScore(haystack: string, query: string): number {
  const hay = haystack.toLowerCase();
  const terms = meaningfulQueryTerms(query);
  if (terms.length === 0) return 0;
  let matched = 0;
  let weight = 0;
  for (const term of terms) {
    weight += 1;
    if (hay.includes(term)) matched += 1;
  }
  if (matched === 0) return 0;
  const coverage = matched / weight;
  const densityBonus = Math.min(0.2, (matched / Math.max(hay.length / 400, 1)) * 0.05);
  return coverage + densityBonus;
}

export function passesRelevanceThreshold(haystack: string, query: string): boolean {
  const terms = meaningfulQueryTerms(query);
  if (terms.length === 0) return true;
  const score = textRelevanceScore(haystack, query);
  if (terms.length === 1) return score >= 0.35;
  return score >= 0.45;
}