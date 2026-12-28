/** Exact token match — not substring inside other numbers/words. */
export function corpusContainsExactToken(corpus: string, token: string): boolean {
  const trimmed = token.trim();
  if (!trimmed || trimmed.length < 2) return false;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:[^\\p{L}\\p{N}]|$)`, 'u');
  return re.test(corpus);
}

const NB_MONTHS =
  '(?:januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember)';

const NB_DATE_PATTERNS: RegExp[] = [
  new RegExp(`\\b\\d{1,2}\\.\\s*${NB_MONTHS}\\s+(?:19|20)\\d{2}\\b`, 'gi'),
  new RegExp(`\\b\\d{1,2}\\.\\d{1,2}\\.(?:19|20)\\d{2}\\b`, 'g'),
];

export function extractNorwegianDatesFromText(text: string): string[] {
  const hits = new Set<string>();
  for (const pattern of NB_DATE_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      const value = match[0]?.trim();
      if (value) hits.add(value);
    }
  }
  return [...hits];
}