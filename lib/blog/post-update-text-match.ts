/** Exact token match — not substring inside other numbers/words. */
export function corpusContainsExactToken(corpus: string, token: string): boolean {
  const trimmed = token.trim();
  if (!trimmed || trimmed.length < 2) return false;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:[^\\p{L}\\p{N}]|$)`, 'u');
  return re.test(corpus);
}

/** Tall i auto-publisering (inkl. enkeltsiffer og grupperte beløp). */
export function corpusContainsExactNumericToken(corpus: string, token: string): boolean {
  const trimmed = token.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) return false;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const digitBoundary = new RegExp(`(?:^|[^\\d])${escaped}(?:[^\\d]|$)`);
  if (digitBoundary.test(corpus)) return true;
  if (trimmed.length >= 4) {
    const collapsed = corpus.replace(/[\s\u00A0]+/g, '');
    if (digitBoundary.test(collapsed)) return true;
  }
  if (trimmed.length >= 2) {
    return corpusContainsExactToken(corpus, trimmed);
  }
  return false;
}

export function normalizeGroupedAmountDigits(text: string): string {
  return text.replace(/[\s\u00A0]+/g, '');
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

const GROUPED_AMOUNT = /\d{1,3}(?:[\s\u00A0]+\d{3})+/g;
const NR_RANGE = /\bnr\.?\s*(\d+)\s*[–\-\u2010-\u2015\u2212‐‑‒–—―]\s*(\d+)\b/giu;

function isFilteredYearToken(digits: string): boolean {
  return digits.length === 4 && digits >= '1900' && digits <= '2099';
}

/** Talltokens etter dokumentref-fjerning og dato-stripping. */
export function numbersMentionedForAuthorityCheck(plainAfterDocRefs: string): string[] {
  const hits = new Set<string>();
  let work = plainAfterDocRefs;
  for (const match of work.matchAll(GROUPED_AMOUNT)) {
    const raw = match[0];
    const norm = normalizeGroupedAmountDigits(raw);
    if (!isFilteredYearToken(norm)) hits.add(norm);
    work = work.replace(raw, ' ');
  }
  work = work.replace(NR_RANGE, (_, a: string, b: string) => {
    const lo = Number.parseInt(a, 10);
    const hi = Number.parseInt(b, 10);
    if (Number.isFinite(lo) && Number.isFinite(hi) && hi >= lo && hi - lo <= 12) {
      for (let i = lo; i <= hi; i += 1) hits.add(String(i));
    }
    return ' ';
  });
  for (const match of work.matchAll(/\b\d+\b/g)) {
    const value = match[0];
    if (!isFilteredYearToken(value)) hits.add(value);
  }
  return [...hits];
}