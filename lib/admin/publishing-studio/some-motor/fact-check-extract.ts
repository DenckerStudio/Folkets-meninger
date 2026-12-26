const URL_RE = /https?:\/\/\S+/gi;

const ORG_PHRASE_BLOCKLIST = new Set(
  [
    'folkets meninger',
    'stortinget',
    'nrk debatten',
    'folketinget',
  ].map((s) => s.toLowerCase()),
);

const PERSON_NAME_RE = /\b([A-ZÆØÅ][a-zæøåé]+(?:\s+[A-ZÆØÅ][a-zæøåé]+){1,3})\b/g;

/** Tall inkl. norske tusenskilletegn og prosent — ignorert inne i URL-er. */
const NUMBER_TOKEN_RE =
  /\b\d{1,3}(?:[.\s]\d{3})+(?:,\d+)?\s*%?|\b\d+(?:,\d+)?\s*%|\b\d+\s*%/g;

export function stripUrlsFromText(text: string): string {
  return text.replace(URL_RE, ' ');
}

export function extractPersonNamesFromPostText(text: string): string[] {
  const names = new Set<string>();
  for (const match of text.matchAll(PERSON_NAME_RE)) {
    const candidate = match[1]?.trim() ?? '';
    if (candidate.length < 5) continue;
    if (ORG_PHRASE_BLOCKLIST.has(candidate.toLowerCase())) continue;
    if (/^#/.test(candidate)) continue;
    names.add(candidate);
  }
  return [...names];
}

export function extractNumericTokensFromPostText(text: string): string[] {
  const scan = stripUrlsFromText(text);
  const tokens = new Set<string>();
  for (const match of scan.matchAll(NUMBER_TOKEN_RE)) {
    const raw = match[0]?.trim() ?? '';
    if (!raw || raw === '%') continue;
    tokens.add(raw);
  }
  return [...tokens];
}

export function digitsOnlyNumberKey(value: string): string {
  return value.replace(/[^\d]/g, '');
}

export function numericTokenSupportedByCorpus(token: string, corpus: string): boolean {
  const trimmed = token.trim();
  if (!trimmed) return true;

  const corpusLower = corpus.toLowerCase();
  const tokenLower = trimmed.toLowerCase();
  if (corpus.includes(trimmed) || corpusLower.includes(tokenLower)) return true;

  const compactToken = trimmed.replace(/\s+/g, '');
  if (corpus.replace(/\s+/g, '').includes(compactToken.replace(/\s+/g, ''))) return true;

  const digits = digitsOnlyNumberKey(trimmed);
  if (digits.length === 0) return true;
  const corpusDigits = digitsOnlyNumberKey(corpus);
  if (corpusDigits.includes(digits)) return true;

  return false;
}