/** Exact token match — not substring inside other numbers/words. */
export function corpusContainsExactToken(corpus: string, token: string): boolean {
  const trimmed = token.trim();
  if (!trimmed || trimmed.length < 2) return false;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:[^\\p{L}\\p{N}]|$)`, 'u');
  return re.test(corpus);
}

export function canonicalDigitsFromRawNumber(raw: string): string {
  return raw.replace(/[ \u00A0]+/g, '');
}

function isFilteredYearToken(digits: string): boolean {
  return digits.length === 4 && digits >= '1900' && digits <= '2099';
}

/** 1–3 siffer + minst én gruppe à nøyaktig 3 siffer (enkelt mellomrom/nbsp, ikke linjeskift). */
export function tryConsumeGroupedAmount(
  text: string,
  index: number,
): { canonical: string; end: number } | null {
  if (index >= text.length || !/\d/.test(text[index])) return null;
  const head = /^\d{1,3}/.exec(text.slice(index));
  if (!head) return null;
  let end = index + head[0].length;
  let sawTriple = false;
  while (end < text.length) {
    const sepChar = text[end];
    if (sepChar !== ' ' && sepChar !== '\u00A0') break;
    const triple = text.slice(end + 1, end + 4);
    if (triple.length !== 3 || !/^\d{3}$/.test(triple)) break;
    if (text[end + 4] !== undefined && /\d/.test(text[end + 4])) break;
    sawTriple = true;
    end += 4;
  }
  if (!sawTriple) return null;
  const raw = text.slice(index, end);
  return { canonical: canonicalDigitsFromRawNumber(raw), end };
}

function consumePlainDigitRun(
  text: string,
  index: number,
): { canonical: string; end: number } | null {
  const m = /^\d+/.exec(text.slice(index));
  if (!m) return null;
  return { canonical: m[0], end: index + m[0].length };
}

/** Deler tall i kanoniske sifferstrenger (felles for brødtekst og autoritativ kilde). */
export function extractCanonicalNumberTokens(text: string): string[] {
  const hits = new Set<string>();
  let i = 0;
  while (i < text.length) {
    if (/\d/.test(text[i])) {
      const grouped = tryConsumeGroupedAmount(text, i);
      if (grouped) {
        if (!isFilteredYearToken(grouped.canonical)) hits.add(grouped.canonical);
        i = grouped.end;
        continue;
      }
      const plain = consumePlainDigitRun(text, i);
      if (plain) {
        if (!isFilteredYearToken(plain.canonical)) hits.add(plain.canonical);
        i = plain.end;
        continue;
      }
    }
    i += 1;
  }
  return [...hits];
}

/** Tall i auto-publisering (inkl. enkeltsiffer og grupperte beløp). */
export function corpusContainsExactNumericToken(corpus: string, token: string): boolean {
  const trimmed = token.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) return false;
  const corpusTokens = extractCanonicalNumberTokens(corpus);
  if (corpusTokens.includes(trimmed)) return true;
  if (trimmed.length === 1) {
    return corpusTokens.includes(trimmed);
  }
  return trimmed.length >= 2 && corpusContainsExactToken(corpus, trimmed);
}

export function normalizeGroupedAmountDigits(text: string): string {
  return canonicalDigitsFromRawNumber(text);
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

const NR_RANGE = /\bnr\.?\s*(\d+)\s*[–\-\u2010-\u2015\u2212‐‑‒–—―]\s*(\d+)\b/giu;

const NR_RANGE_EXPAND_MAX = 12;

/** Talltokens etter dokumentref-fjerning og dato-stripping. */
export function numbersMentionedForAuthorityCheck(plainAfterDocRefs: string): string[] {
  const hits = new Set<string>();
  let work = plainAfterDocRefs.replace(NR_RANGE, (_, a: string, b: string) => {
    const lo = Number.parseInt(a, 10);
    const hi = Number.parseInt(b, 10);
    if (Number.isFinite(lo) && Number.isFinite(hi) && hi >= lo && hi - lo <= NR_RANGE_EXPAND_MAX) {
      for (let i = lo; i <= hi; i += 1) hits.add(String(i));
    } else {
      hits.add(a);
      hits.add(b);
    }
    return ' ';
  });
  for (const token of extractCanonicalNumberTokens(work)) {
    hits.add(token);
  }
  return [...hits];
}